'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';
import { cssBezier, GD_BEZIER, gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import { INBOX_MOTION } from './inbox-motion';

type Seen = {
  ready: boolean;
  sig: string;
  tops: Map<string, number>;
  nodes: Map<string, HTMLElement>;
  trayH: number;
};

const OUT = cssBezier(GD_BEZIER.out);
const SCRIPT_OUT = cssBezier(GD_BEZIER.scriptOut);

/** A leaver (shared 9.28): a copy stays at its old place, out of reach, and fades over 90 ms while it scales to .96. */
const leave = (node: HTMLElement, list: HTMLElement, top: number) => {
  const { leaveMs, arriveMs, arriveScale, trayFadeMs } = INBOX_MOTION.reflow;
  const ghost = node.cloneNode(true) as HTMLElement;
  for (const el of [ghost, ...Array.from(ghost.querySelectorAll('[id]'))]) el.removeAttribute('id');
  for (const name of ['role', 'aria-posinset', 'aria-setsize']) ghost.removeAttribute(name);
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, { position: 'absolute', top: `${top}px`, insetInline: '0' });
  list.append(ghost);
  ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: leaveMs,
    easing: 'ease-out',
    fill: 'forwards',
  });
  ghost.animate([{}, { scale: arriveScale }], {
    duration: arriveMs,
    easing: SCRIPT_OUT,
    fill: 'forwards',
  });
  // If the list unmounts first the copy goes with it, and removing a detached node does nothing.
  setTimeout(() => ghost.remove(), trayFadeMs);
};

/**
 * Web: the Inbox list's motion (design.md 7.1, 7.3, 7.6; shared 9.28, 10.9). `keys` are the tray's items in
 * order (group labels and rows). When the list first lands, the first 16 items enter in order, 28 ms apart, on
 * the layout spring. When the items change, leavers fade at their old place, items that stayed slide from their
 * old place 70 ms in, new items fade in after 150 ms, and the tray's height follows over 240 ms after 70.
 * Reduced motion: no entrance and nothing travels; new items fade in over 120 ms.
 * ponytail: a re-flow mid-slide starts from the row's laid-out place, not from where the slide had it; row
 * places are measured only when the items or the ready flag change, so a resize between two changes is not seen.
 */
export const useInboxMotion = (keys: readonly string[], ready: boolean, reduced: boolean) => {
  const els = useRef(new Map<string, HTMLElement>());
  const list = useRef<HTMLElement | null>(null);
  const tray = useRef<HTMLElement | null>(null);
  const seen = useRef<Seen | null>(null);
  const sig = keys.join('|');

  useLayoutEffect(() => {
    const before = seen.current;
    // Nothing the motion reads changed: skip measuring every row on this render.
    if (before !== null && before.ready === ready && before.sig === sig) return;
    const tops = new Map<string, number>();
    for (const k of keys) {
      const el = els.current.get(k);
      if (el !== undefined) tops.set(k, el.offsetTop);
    }
    const trayH = tray.current?.offsetHeight ?? 0;
    seen.current = { ready, sig, tops, nodes: new Map(els.current), trayH };
    if (!ready) return;
    const { enter, reflow } = INBOX_MOTION;

    if (!before?.ready) {
      if (reduced) return;
      const spring = {
        duration: gdSpringCurve('layout').durationMs,
        easing: gdSpringEasing('layout'),
      };
      keys.slice(0, enter.rows).forEach((k, i) =>
        els.current
          .get(k)
          ?.animate([{ opacity: 0, translate: `0 ${enter.dy}px`, scale: enter.scale }, {}], {
            ...spring,
            delay: i * enter.stepMs,
            fill: 'backwards',
          }),
      );
      return;
    }

    const now = new Set(keys);
    if (!reduced && list.current !== null) {
      for (const [k, node] of before.nodes)
        if (!now.has(k)) leave(node, list.current, before.tops.get(k) ?? 0);
    }
    // Into an empty Inbox, the tray fades in (7.6).
    if (before.sig === '' && tray.current !== null)
      tray.current.animate([{ opacity: 0 }, {}], {
        duration: reduced ? INBOX_MOTION.reducedMs : reflow.trayMs,
      });
    for (const k of keys) {
      const el = els.current.get(k);
      if (el === undefined) continue;
      const was = before.tops.get(k);
      if (was === undefined) {
        el.animate(
          [{ opacity: 0, scale: reflow.arriveScale }, {}],
          reduced
            ? { duration: INBOX_MOTION.reducedMs }
            : {
                duration: reflow.arriveMs,
                delay: reflow.arriveWaitMs,
                easing: SCRIPT_OUT,
                fill: 'backwards',
              },
        );
      } else if (!reduced && was !== el.offsetTop) {
        el.animate([{ translate: `0 ${was - el.offsetTop}px` }, {}], {
          duration: reflow.slideMs,
          delay: reflow.slideWaitMs,
          easing: OUT,
          fill: 'backwards',
        });
      }
    }
    if (!reduced && tray.current !== null && before.trayH > 0 && before.trayH !== trayH)
      tray.current.animate([{ height: `${before.trayH}px` }, { height: `${trayH}px` }], {
        duration: reflow.trayMs,
        delay: reflow.trayWaitMs,
        easing: OUT,
        fill: 'backwards',
      });
  });

  // One ref callback per key for the screen's life, so a render does not detach and re-attach every item.
  const refs = useRef(new Map<string, (node: unknown) => void>());
  const register = useCallback((key: string) => {
    const known = refs.current.get(key);
    if (known !== undefined) return known;
    const ref = (node: unknown) => {
      if (node === null) {
        els.current.delete(key);
        refs.current.delete(key);
      } else els.current.set(key, node as HTMLElement);
    };
    refs.current.set(key, ref);
    return ref;
  }, []);

  /** Where an item sits in the list now (the lens follows it), from the last layout. */
  const box = (key: string): { top: number; height: number } | null => {
    const el = els.current.get(key);
    return el === undefined ? null : { top: el.offsetTop, height: el.offsetHeight };
  };

  return { register, list, tray, box };
};
