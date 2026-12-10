import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);

beforeEach(resetRuntime);

const real = { all: 12, attention: 5, new: 1, onTrack: 6 };
const last = { all: 11, attention: 4, new: 1, onTrack: 6 };
const zero = { all: 0, attention: 0, new: 0, onTrack: 0 };

describe("the chips' counts through a first load (7.1 steps 1 and 2; state 1)", () => {
  it('loading: hidden, at the width of the last counts seen', async () => {
    const { useClientsChipCounts } = await import('./use-clients-chip-counts');
    expect(render(() => useClientsChipCounts(null, last))).toEqual({ counts: last, hidden: true });
  });
  it('loading with nothing remembered: hidden zeros', async () => {
    const { useClientsChipCounts } = await import('./use-clients-chip-counts');
    expect(render(() => useClientsChipCounts(null, null))).toEqual({ counts: zero, hidden: true });
  });
  it('on data every count is set to 0, still hidden, then to its value, so it rolls up', async () => {
    const { useClientsChipCounts } = await import('./use-clients-chip-counts');
    render(() => useClientsChipCounts(null, last));
    commit();
    expect(render(() => useClientsChipCounts(real, last))).toEqual({ counts: zero, hidden: true });
    commit();
    expect(render(() => useClientsChipCounts(real, last))).toEqual({ counts: real, hidden: false });
  });
  it('with the answer already there at mount (back from a client page) the counts are simply there', async () => {
    const { useClientsChipCounts } = await import('./use-clients-chip-counts');
    expect(render(() => useClientsChipCounts(real, last))).toEqual({ counts: real, hidden: false });
  });
});
