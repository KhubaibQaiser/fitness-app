import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanSummary } from '@gymos/contracts';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);

const { usePlanDeckNotPublished } = await import('./use-plan-deck-not-published');

const LINE = "Version 42 wasn't published. It is still saved as a draft.";
const say = vi.fn();
let shownId: string | null = 'p42';
let status = 'DRAFT';
const show = () => {
  const model = render(() =>
    usePlanDeckNotPublished({
      shownId,
      plans: [
        { id: 'p42', version: 42, status },
        { id: 'p40', version: 40, status: 'NEEDS_REVIEW' },
      ] as unknown as PlanSummary[],
      say,
    }),
  );
  commit();
  return model;
};

beforeEach(() => {
  resetRuntime();
  say.mockClear();
  shownId = 'p42';
  status = 'DRAFT';
});

describe('a refused publish, when the page moves to another version (O580)', () => {
  it('says once what happened to that version, only while another one shows', () => {
    show().refused('p42');
    expect(show().line).toBeNull();
    shownId = null;
    expect(show().line).toBeNull();
    shownId = 'p40';
    expect(show().line).toBe(LINE);
    show();
    expect(say).toHaveBeenCalledExactlyOnceWith(LINE);
  });
  it('is gone for good once the coach opens that draft', () => {
    show().refused('p42');
    shownId = 'p40';
    show();
    shownId = 'p42';
    show();
    shownId = 'p40';
    show();
    expect(show().line).toBeNull();
  });
  it('stays while the next page loads', () => {
    show().refused('p42');
    shownId = 'p40';
    show();
    shownId = null;
    show();
    shownId = 'p40';
    expect(show().line).toBe(LINE);
  });
  it('is gone once it is forgotten: a new publish starts, or the coach leaves', () => {
    show().refused('p42');
    shownId = 'p40';
    show();
    show().forget();
    expect(show().line).toBeNull();
  });
  it('a refusal right after one was forgotten is still said', () => {
    show().refused('p42');
    shownId = 'p40';
    show();
    show().forget();
    shownId = 'p42';
    show().refused('p42');
    show();
    shownId = 'p40';
    expect(show().line).toBe(LINE);
  });
  it('is not said when the draft no longer exists', () => {
    show().refused('p42');
    shownId = 'p40';
    status = 'DISCARDED';
    expect(show().line).toBeNull();
    expect(say).not.toHaveBeenCalled();
  });
  it('a refusal of the live plan keeps the line about the draft', () => {
    show().refused('p42');
    shownId = 'p40';
    show();
    show().refused('p40');
    expect(show().line).toBe(LINE);
  });
});
