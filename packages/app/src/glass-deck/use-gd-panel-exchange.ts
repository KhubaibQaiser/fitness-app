'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import type { View } from 'react-native';
import {
  GD_FORM,
  gdAnimate,
  gdExchangeMoves,
  gdSpringCurve,
  gdSpringEasing,
  useReducedMotion,
} from '@gymos/ui';

/**
 * Web: changing what the panel holds (9.10). On a new `contentKey` the old content stays one more moment,
 * out of the flow, fading out over 100 ms `linear` while it slides 16 px away; the new content arrives from
 * 16 px on the other side, on the layout spring, from 100 ms in. Under reduced motion it is a cut and the
 * new content fades in over 120 ms. Nothing animates before the screen is ready or on the first content.
 */
export const useGdPanelExchange = (
  contentKey: string,
  direction: 1 | -1,
  ready: boolean,
  children: ReactNode,
) => {
  const reduced = useReducedMotion();
  const [leaving, setLeaving] = useState<{ key: string; node: ReactNode } | null>(null);
  const last = useRef({ key: contentKey, node: children });
  const arrive = useRef<ComponentRef<typeof View>>(null);
  const out = useRef<ComponentRef<typeof View>>(null);
  const first = useRef(true);
  // After each commit, remember what was drawn: the next change of key shows it once more, leaving.
  useEffect(() => {
    last.current = { key: contentKey, node: children };
  });
  // Before paint, so the old content is never missing for a frame.
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!ready) return;
    if (!reduced) setLeaving(last.current);
    const el = arrive.current as unknown;
    if (!(el instanceof Element)) return;
    const { inFrom } = gdExchangeMoves(direction);
    void gdAnimate(
      el,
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
    // Runs on a change of key only; direction, readiness and motion setting are read as they are then.
  }, [contentKey]);
  useEffect(() => {
    const el = out.current as unknown;
    if (leaving === null || !(el instanceof Element)) return;
    const { outTo } = gdExchangeMoves(direction);
    void gdAnimate(
      el,
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: `translateX(${outTo}px)` },
      ],
      { dur: GD_FORM.panel.exchange.outMs, ease: 'linear', fill: 'both' },
      { reduced: false },
    ).then(() => setLeaving(null));
    // One leave per change of key.
  }, [leaving?.key]);
  return { leaving, arrive, out };
};
