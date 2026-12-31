// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HANDOFF } from '../handoff/handoff-spec';
import type { HandoffPhase, HandoffToday } from '../handoff/handoff-store';
import { useHandoffDataHold } from '../handoff/use-handoff-data-hold';
import type { DeckClient } from './today-deck-data';
import { deckLayout } from './today-deck-layout';
import { useTodayHandoff } from './use-today-handoff';
import { useTodayHandoffFace } from './use-today-handoff-face';

const session = vi.hoisted(() => {
  const initialPhase = (): HandoffPhase => 'idle';
  return {
    phase: initialPhase(),
    late: false,
    elapsed: 0,
    report: vi.fn<(value: HandoffToday) => void>(),
  };
});
vi.mock('../handoff/use-handoff', () => ({ useHandoff: () => session }));
vi.mock('../handoff/handoff-store', () => ({
  handoffStore: { elapsed: () => session.elapsed, setToday: session.report },
}));
vi.mock('./components/today-card/components/today-card-skeleton', () => ({
  TodayCardSkeleton: () => null,
}));
vi.mock('./components/today-handoff-face', () => ({ TodayHandoffFace: () => null }));
vi.mock('@gymos/ui', () => ({
  GD_SHELL: { pad: { start: 0 } },
  gdBreakpoint: () => 'phone',
  useGdColors: () => ({}),
  useReducedMotion: () => false,
}));

const client: DeckClient = {
  id: 'client-1',
  name: 'A coach’s client',
  kind: 'due',
  days: 0,
  figure: null,
  reason: 'Check-in due',
  peek: 'Due',
  href: '/clients/client-1',
  startsCheckIn: false,
  weights: [],
  unit: 'kg',
  lastNote: null,
  earlierNotes: [],
  weighIns: [],
  plan: null,
};

let root: Root;
beforeEach(() => {
  session.phase = 'idle';
  session.late = false;
  session.elapsed = 0;
  session.report.mockClear();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('section'));
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('reports a resized slot once and announces late data through Today after landing', () => {
  const announce = vi.fn<(text: string) => void>();
  const Harness = ({ width, top }: { width: number; top: DeckClient | null }) => {
    useTodayHandoff({
      top,
      none: false,
      layout: deckLayout(width, 844, 0),
      reduced: false,
      clients: 1,
      announce,
    });
    return null;
  };
  const draw = (width: number, top: DeckClient | null) => {
    act(() => root.render(createElement(Harness, { width, top })));
  };

  session.phase = 'arriving';
  draw(390, null);
  expect(session.report).toHaveBeenCalledWith(
    expect.objectContaining({ state: 'waiting', line: null }),
  );
  draw(390, null);
  expect(session.report).toHaveBeenCalledOnce();
  draw(400, null);
  expect(session.report).toHaveBeenCalledTimes(2);
  expect(announce).not.toHaveBeenCalled();

  session.phase = 'idle';
  draw(400, client);
  draw(400, client);
  expect(session.report).toHaveBeenCalledTimes(2);
  expect(announce).toHaveBeenCalledExactlyOnceWith('Today. 1 client needs you.');
});

it('starts the handoff chart at the absolute cue without restarting on a height change', () => {
  vi.useFakeTimers();
  session.elapsed = 80;
  let drawn: boolean | undefined;
  const Face = ({ height }: { height: number }) => {
    drawn = useTodayHandoffFace(height).drawn;
    return null;
  };
  const draw = (height: number) => {
    act(() => root.render(createElement(Face, { height })));
  };
  const advance = (ms: number) => {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  };
  draw(240);
  advance(60);
  draw(260);
  advance(59);
  expect(drawn).toBe(false);
  advance(1);
  expect(drawn).toBe(true);
});

it.each([false, true])(
  'classifies early and late data at the handoff cutoff (late: %s)',
  (late) => {
    vi.useFakeTimers();
    const container = document.createElement('section');
    const holdRoot = createRoot(container);
    const Report = ({ hasData }: { hasData: boolean }) =>
      createElement('span', null, useHandoffDataHold(hasData) ? 'card' : 'waiting');
    const draw = (hasData: boolean) => {
      act(() => holdRoot.render(createElement(Report, { hasData })));
    };

    try {
      session.phase = 'flying';
      draw(false);
      session.elapsed = HANDOFF.dataBy + (late ? 1 : 0);
      draw(true);
      expect(container.textContent).toBe(late ? 'waiting' : 'card');

      session.phase = 'idle';
      draw(true);
      expect(container.textContent).toBe(late ? 'waiting' : 'card');
      act(() => {
        vi.advanceTimersByTime(HANDOFF.skeletonMinMs);
      });
      expect(container.textContent).toBe('card');
    } finally {
      act(() => holdRoot.unmount());
    }
  },
);
