'use client';

import { useCallback, useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import {
  GD_FORM,
  gdAnimate,
  gdExchangeMoves,
  gdSpringCurve,
  gdSpringEasing,
  useReducedMotion,
} from '@gymos/ui';
import { gdStripCopy } from './gd-panel-copy';

/**
 * Web: changing what the panel holds (9.10). On a new `contentKey` the old content stays one more moment, out of
 * the flow, fading out over 100 ms `linear` while it slides 16 px away; the new content arrives from 16 px on the
 * other side, on the layout spring, from 100 ms in. Under reduced motion it is a cut and the new content fades in
 * over 120 ms. Nothing animates on the first content or before the screen is ready.
 *
 * The leaving content is a static copy of the old content's DOM, taken as that content unmounts (`onLeave`), with
 * its ids and names stripped and the layer `inert` and `aria-hidden`: not a second live React tree, which would
 * overwrite forwarded refs, double ids and replay mount effects. It is removed when its fade ends, unless a newer
 * change has replaced it (the token).
 */
export const useGdPanelExchange = (contentKey: string, direction: 1 | -1, ready: boolean) => {
  const reduced = useReducedMotion();
  const arrive = useRef<ComponentRef<typeof View>>(null);
  const leave = useRef<ComponentRef<typeof View>>(null);
  // Compared, not flipped: React Strict Mode runs an effect twice on mount, and a flag would play the exchange then.
  const previous = useRef(contentKey);
  const copy = useRef<{ key: string; node: Node } | null>(null);
  const token = useRef(0);
  const onLeave = useCallback((key: string, node: Node) => {
    // Stripped as it is taken: it never sits anywhere holding a secret, shown or not.
    gdStripCopy(node);
    copy.current = { key, node };
  }, []);
  useLayoutEffect(() => {
    if (previous.current === contentKey) return;
    const from = previous.current;
    previous.current = contentKey;
    // Taken now, whatever follows: a copy that is not shown must not stay in memory (it can hold a typed password).
    const old = copy.current;
    copy.current = null;
    if (!ready) return;
    const { outTo, inFrom } = gdExchangeMoves(direction);
    const incoming = arrive.current as unknown;
    if (incoming instanceof Element)
      void gdAnimate(
        incoming,
        [
          { opacity: 0, transform: `translateX(${inFrom}px)` },
          { opacity: 1, transform: 'none' },
        ],
        {
          dur: gdSpringCurve('layout').durationMs,
          ease: gdSpringEasing('layout'),
          delay: GD_FORM.panel.exchange.inDelayMs,
        },
        { reduced },
      );
    const layer = leave.current as unknown;
    if (reduced || old?.key !== from || !(layer instanceof HTMLElement)) return;
    for (const running of layer.getAnimations()) running.cancel();
    layer.inert = true;
    layer.replaceChildren(old.node);
    const mine = ++token.current;
    const fade = async () => {
      try {
        await gdAnimate(
          layer,
          [
            { opacity: 1, transform: 'none' },
            { opacity: 0, transform: `translateX(${outTo}px)` },
          ],
          { dur: GD_FORM.panel.exchange.outMs, ease: 'linear', fill: 'both' },
          { reduced: false },
        );
      } finally {
        // Also when the animation fails: the copy never stays. The failure is not swallowed: it surfaces as an unhandled rejection.
        if (token.current === mine) layer.replaceChildren();
      }
    };
    void fade();
    // Runs on a change of key only; direction, readiness and motion setting are read as they are then.
  }, [contentKey]);
  return { arrive, leave, onLeave };
};
