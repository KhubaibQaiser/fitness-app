import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSkeletonGate, type SkeletonPhase } from './skeleton-gate';

const start = (loading: boolean) => {
  const phases: SkeletonPhase[] = [];
  const gate = createSkeletonGate(loading, (phase) => phases.push(phase));
  return { gate, phases };
};

describe('skeleton gate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows no skeleton for a load under 300 ms', () => {
    const { gate, phases } = start(true);
    vi.advanceTimersByTime(250);
    gate.setLoading(false);
    vi.advanceTimersByTime(1000);
    expect(phases).toEqual(['content']);
  });

  it('shows the skeleton once loading passes 300 ms', () => {
    const { gate, phases } = start(true);
    expect(gate.phase()).toBe('idle');
    vi.advanceTimersByTime(300);
    expect(phases).toEqual(['skeleton']);
  });

  it('keeps a shown skeleton for at least 300 ms, so it never flickers', () => {
    const { gate, phases } = start(true);
    vi.advanceTimersByTime(350);
    gate.setLoading(false);
    expect(gate.phase()).toBe('skeleton');
    vi.advanceTimersByTime(249);
    expect(gate.phase()).toBe('skeleton');
    vi.advanceTimersByTime(1);
    expect(phases).toEqual(['skeleton', 'content']);
  });

  it('swaps at once when the skeleton has already been up long enough', () => {
    const { gate, phases } = start(true);
    vi.advanceTimersByTime(900);
    gate.setLoading(false);
    expect(phases).toEqual(['skeleton', 'content']);
  });

  it('cancels a pending swap when loading starts again', () => {
    const { gate } = start(true);
    vi.advanceTimersByTime(350);
    gate.setLoading(false);
    gate.setLoading(true);
    vi.advanceTimersByTime(1000);
    expect(gate.phase()).toBe('skeleton');
  });

  it('starts from content when nothing is loading, and gates a later load the same way', () => {
    const { gate, phases } = start(false);
    expect(gate.phase()).toBe('content');
    gate.setLoading(true);
    expect(gate.phase()).toBe('idle');
    vi.advanceTimersByTime(300);
    expect(phases).toEqual(['idle', 'skeleton']);
  });

  it('stops its timers when disposed', () => {
    const { gate, phases } = start(true);
    gate.dispose();
    vi.advanceTimersByTime(1000);
    expect(phases).toEqual([]);
  });
});
