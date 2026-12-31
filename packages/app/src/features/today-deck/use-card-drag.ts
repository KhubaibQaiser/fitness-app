'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { cardIdOf, placeFace, type CardRegistry } from './today-card-registry';
import {
  DRAG,
  intentOf,
  release,
  rubberBand,
  tiltDeg,
  type Release,
  type Sample,
} from './today-deck-drag';
import { transitionCss } from './today-motion-style';

export type DragEnv = {
  registry: CardRegistry;
  /** The top card's id, or null with nobody up. */
  front: string | null;
  blocked: boolean;
  reduced: boolean;
  canTurn: boolean;
  canSkip: boolean;
  scrolls: boolean;
  /** The stage light, which follows the card at 60%. */
  light: HTMLElement | null;
  /** Skip and the primary swell with progress (3.10). */
  skipButton: HTMLElement | null;
  goButton: HTMLElement | null;
  onRelease: (r: Release, dir: 1 | -1) => void;
  onStart: () => void;
  onPeekTap: (id: string) => void;
};

type Drag = {
  id: string;
  x0: number;
  y0: number;
  low: boolean;
  t0: number;
  pts: Sample[];
  dx: number;
  dy: number;
  moved: boolean;
  half: 1 | -1;
  scroll: { el: Element; from: number } | null;
};

const swell = (el: HTMLElement | null, by: number) => {
  if (el !== null) el.style.transform = by === 0 ? '' : `scale(${1 + by})`;
};

/**
 * Web: the top card follows the finger (design.md 5.5, 5.6, 6.1). Pointer events on the deck, as the
 * prototype has them; every frame writes the face's transform, the stamps, the light and the swells
 * directly. The release is decided by `release()` and handed back.
 */
export const useCardDrag = (deck: RefObject<HTMLElement | null>, env: DragEnv) => {
  const live = useRef(env);
  useLayoutEffect(
    function syncCardDragInputs() {
      live.current = env;
    },
    [env],
  );

  useEffect(
    function listenForCardPointerEvents() {
      const host = deck.current;
      if (host === null) return undefined;
      let drag: Drag | null = null;

      const reset = (id: string) => {
        const parts = live.current.registry.get(id);
        if (parts === undefined) return;
        const { light, skipButton, goButton, reduced } = live.current;
        parts.face.style.removeProperty('will-change');
        parts.face.style.transition = transitionCss('card', reduced);
        placeFace(parts.face, 0, 0, 0, 1);
        parts.face.style.removeProperty('transform');
        parts.act.style.opacity = '0';
        parts.skip.style.opacity = '0';
        if (light !== null) {
          light.style.transition = transitionCss('need', reduced);
          light.style.removeProperty('transform');
        }
        swell(skipButton, 0);
        swell(goButton, 0);
      };

      const down = (e: PointerEvent) => {
        const env = live.current;
        const id = cardIdOf(env.registry, e.target);
        if (id === null || env.blocked || e.button !== 0) return;
        if (id !== env.front) return;
        if (e.target instanceof Element && e.target.closest('[role="button"],button,a')) return;
        const parts = env.registry.get(id);
        if (parts === undefined) return;
        const r = parts.card.getBoundingClientRect();
        drag = {
          id,
          x0: e.clientX,
          y0: e.clientY,
          low: e.clientY > r.top + r.height * DRAG.lowShare,
          t0: e.timeStamp,
          pts: [],
          dx: 0,
          dy: 0,
          moved: false,
          half: e.clientX < r.left + r.width / 2 ? -1 : 1,
          scroll: null,
        };
        try {
          host.setPointerCapture(e.pointerId);
        } catch {
          // A pointer that already ended cannot be captured; the drag still follows its moves on the deck.
        }
      };

      const move = (e: PointerEvent) => {
        if (drag === null) return;
        const env = live.current;
        const parts = env.registry.get(drag.id);
        if (parts === undefined) return;
        const raw = { dx: e.clientX - drag.x0, dy: e.clientY - drag.y0 };
        if (drag.scroll !== null) {
          drag.scroll.el.scrollTop = drag.scroll.from - raw.dy;
          return;
        }
        if (!drag.moved) {
          if (Math.hypot(raw.dx, raw.dy) < DRAG.tapPx) return;
          const upright = Math.abs(raw.dy) > Math.abs(raw.dx);
          const el = host.closest('[data-gd-scroll]');
          if (env.scrolls && upright && e.pointerType !== 'touch' && el !== null) {
            drag.scroll = { el, from: el.scrollTop };
            el.scrollTop -= raw.dy;
            return;
          }
          drag.moved = true;
          env.onStart();
          parts.face.style.transition = 'none';
          parts.face.style.willChange = 'transform';
          parts.card.style.cursor = 'grabbing';
          if (env.light !== null) env.light.style.transition = 'none';
        }
        const { dx, dy } = rubberBand(raw.dx, raw.dy);
        drag.dx = dx;
        drag.dy = dy;
        drag.pts.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
        if (drag.pts.length > DRAG.samples) drag.pts.shift();
        placeFace(parts.face, dx, dy, tiltDeg(dx, drag.low), DRAG.grow);
        const pull = intentOf(dx, dy);
        const intent = env.scrolls && pull.kind === 'skip' ? { kind: null, progress: 0 } : pull;
        parts.act.style.opacity = String(intent.kind === 'act' ? intent.progress : 0);
        parts.skip.style.opacity = String(intent.kind === 'skip' ? intent.progress : 0);
        if (env.light !== null)
          env.light.style.transform = `translate3d(${dx * DRAG.light}px,${dy * DRAG.light}px,0)`;
        swell(env.goButton, intent.kind === 'act' ? intent.progress * 0.035 : 0);
        swell(env.skipButton, intent.kind === 'skip' ? intent.progress * 0.07 : 0);
      };

      const end = (e: PointerEvent) => {
        const d = drag;
        drag = null;
        if (d?.scroll !== null) return;
        const env = live.current;
        const parts = env.registry.get(d.id);
        if (parts !== undefined) parts.card.style.cursor = '';
        const result = release({
          moved: d.moved,
          cancelled: e.type === 'pointercancel',
          heldMs: e.timeStamp - d.t0,
          dx: d.dx,
          dy: d.dy,
          pts: d.pts,
          canTurn: env.canTurn,
          canSkip: env.canSkip && !env.scrolls,
        });
        // A skip throws from where the finger left it; everything else snaps back on the card spring.
        if (result.kind !== 'skip' && d.moved) reset(d.id);
        if (d.moved || result.kind === 'turn') env.onRelease(result, d.half);
      };

      const click = (e: MouseEvent) => {
        const env = live.current;
        const id = cardIdOf(env.registry, e.target);
        if (id !== null && id !== env.front && !env.blocked) env.onPeekTap(id);
      };

      host.addEventListener('pointerdown', down);
      host.addEventListener('pointermove', move);
      host.addEventListener('pointerup', end);
      host.addEventListener('pointercancel', end);
      host.addEventListener('click', click);
      return () => {
        host.removeEventListener('pointerdown', down);
        host.removeEventListener('pointermove', move);
        host.removeEventListener('pointerup', end);
        host.removeEventListener('pointercancel', end);
        host.removeEventListener('click', click);
      };
    },
    [deck],
  );
};
