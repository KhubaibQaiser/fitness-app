import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import type { PlanSummary } from '@gymos/contracts';
import {
  discardWords,
  draftSaveFailure,
  itemSaveFailure,
  planMenuRows,
  renameWords,
} from './plan-deck-draft';

const ids = (status: Parameters<typeof planMenuRows>[0]) => planMenuRows(status).map((r) => r.id);
const version = (n: number, status: PlanSummary['status']) =>
  ({ id: `p${n}`, version: n, status }) as PlanSummary;

describe('the More menu rows (design 5.7, 17.4; O404 keeps the classic editor)', () => {
  it('a draft: rename, the classic editor, discard in red; no PDF', () => {
    expect(planMenuRows('DRAFT')).toEqual([
      { id: 'rename', icon: 'edit', label: 'Rename the plan' },
      { id: 'classic', icon: 'edit', label: 'Edit in the classic editor' },
      { id: 'discard', icon: 'x', label: 'Discard this draft', danger: true },
    ]);
  });
  it('needs review: discard is off and says why', () => {
    expect(planMenuRows('NEEDS_REVIEW')[2]).toEqual({
      id: 'discard',
      icon: 'x',
      label: 'Discard this draft',
      small: 'Only a draft can be discarded',
      disabled: true,
    });
  });
  it('a live plan: the PDF and the classic editor, nothing that edits a draft', () => {
    expect(ids('PUBLISHED')).toEqual(['pdf', 'classic']);
  });
  it('no plan on the page: the classic editor only', () => {
    expect(ids(null)).toEqual(['classic']);
  });
});

describe('the discard dialog names what the client keeps (5.12)', () => {
  it('with a live version it names that version, not the number before the draft', () => {
    expect(
      discardWords(version(5, 'DRAFT'), [
        version(5, 'DRAFT'),
        version(4, 'SUPERSEDED'),
        version(3, 'PUBLISHED'),
      ]),
    ).toEqual({
      title: 'Discard draft version 5?',
      line: "Version 3 stays live. The draft's changes are lost.",
    });
  });
  it('without a live version it names the older draft that stays', () => {
    expect(discardWords(version(4, 'DRAFT'), [version(4, 'DRAFT'), version(3, 'DRAFT')]).line).toBe(
      "Draft version 3 stays. This draft's changes are lost.",
    );
  });
  it('without one it says the client has no plan', () => {
    expect(discardWords(version(1, 'DRAFT'), [version(1, 'DRAFT')]).line).toBe(
      'The client has no plan until you generate a new draft.',
    );
  });
});

describe('rename words (9.2)', () => {
  it('says the new name, or that it was cleared', () => {
    expect(renameWords('Ramadan plan')).toBe('Plan named Ramadan plan.');
    expect(renameWords('')).toBe('Plan name cleared.');
  });
});

describe('a failed save (17.7: a plan changed elsewhere is loaded again)', () => {
  it.each([
    [422, 'PLAN_NOT_EDITABLE'],
    [422, 'PLAN_NOT_DISCARDABLE'],
    [404, 'NOT_FOUND'],
    [409, 'PLAN_CHANGED'],
  ])('%s %s: the plan moved on', (status, code) => {
    expect(draftSaveFailure(new ApiError(status, code, 'x'))).toEqual({ kind: 'moved' });
  });
  it('a dropped connection and any other failure keep the work and say so', () => {
    expect(draftSaveFailure(new TypeError('Failed to fetch'))).toEqual({
      kind: 'failed',
      line: 'The connection dropped. Try again.',
    });
    expect(draftSaveFailure(new ApiError(500, 'INTERNAL', 'x'))).toEqual({
      kind: 'failed',
      line: 'Something went wrong. Try again.',
    });
  });
});

describe('a food that breaks a dietary rule, refused by the server (O501)', () => {
  it('says why and offers no retry', () => {
    expect(itemSaveFailure(new ApiError(422, 'FOOD_RULE_CONFLICT', 'x'))).toEqual({
      kind: 'failed',
      line: "Not saved: this food breaks one of the client's food rules.",
      retry: false,
    });
  });
});
