import { describe, expect, it, vi } from 'vitest';
import type { DeckClient } from './today-deck-data';
import { todayWellsState } from './use-today-wells';

// The pure part only; the kit's colours and hook are not needed here.
vi.mock('@gymos/ui', () => ({
  GLASS_DECK_COLORS: {},
  useGlassDeckMode: () => 'light',
}));
vi.mock('../../glass-deck/gd-text', () => ({ gdText: () => ({}) }));

const bare: DeckClient = {
  id: 'a',
  name: 'Ayesha Khan',
  kind: 'flag',
  days: 2,
  figure: null,
  reason: 'Red flag',
  peek: 'Flagged',
  href: '/clients/a',
  startsCheckIn: false,
  weights: [{ kg: 82.4, date: '1 Dec' }],
  unit: 'kg',
  lastNote: null,
  earlierNotes: [],
  weighIns: [],
  plan: null,
};

const full: DeckClient = {
  ...bare,
  weights: [82.4, 81.9, 81.2, 80.8, 80.1].map((kg, i) => ({ kg, date: `${i + 1} Dec` })),
  lastNote: { date: '12 Dec', body: 'Latest.' },
  earlierNotes: [
    { date: '5 Dec', body: 'Sleep is better.' },
    { date: '28 Nov', body: 'Travelling.' },
    { date: '21 Nov', body: 'Old one.' },
  ],
  weighIns: [
    { date: '10 Dec', weight: '81.2 kg', dir: 'down', move: 0.6 },
    { date: '3 Dec', weight: '81.9 kg', dir: 'down', move: 1 },
    { date: '26 Nov', weight: '82.4 kg', dir: 'flat', move: 0 },
  ],
  plan: { line: 'Plan v3', live: true },
};

describe('todayWellsState', () => {
  it('shows all three wells for a client with no earlier weigh-ins, notes or plan, all empty', () => {
    const w = todayWellsState(bare, undefined);
    expect(w.showNotes).toBe(true);
    expect(w.showPlan).toBe(true);
    expect(w.rowsEmpty).toBe(true);
    expect(w.notesEmpty).toBe(true);
    expect(w.plan).toBeNull();
  });

  it('shows the content of a client that has it, not empty', () => {
    const w = todayWellsState(full, undefined);
    expect(w.showNotes).toBe(true);
    expect(w.showPlan).toBe(true);
    expect(w.rowsEmpty).toBe(false);
    expect(w.notesEmpty).toBe(false);
    expect(w.plan).not.toBeNull();
    expect(w.plan).toEqual({ line: 'Plan v3', live: true });
  });

  it('hides the notes well when drops.notes, even when it is empty', () => {
    const w = todayWellsState(bare, {
      secondNote: false,
      fourthWeighIn: false,
      plan: false,
      notes: true,
    });
    expect(w.showNotes).toBe(false);
    expect(w.notesEmpty).toBe(true);
  });

  it('hides the plan well when drops.plan, even when it is empty', () => {
    const w = todayWellsState(bare, {
      secondNote: false,
      fourthWeighIn: false,
      plan: true,
      notes: false,
    });
    expect(w.showPlan).toBe(false);
    expect(w.plan).toBeNull();
  });

  it('keeps the first earlier note and the first three weigh-ins under the drops', () => {
    const w = todayWellsState(full, {
      secondNote: true,
      fourthWeighIn: true,
      plan: false,
      notes: false,
    });
    expect(w.notes).toHaveLength(1);
    expect(w.rows).toHaveLength(3);
    expect(w.notesEmpty).toBe(false);
  });
});
