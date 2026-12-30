import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import type { PlanSummary } from '@gymos/contracts';
import {
  discardWords,
  draftSaveFailure,
  newMealsFailure,
  planMenuRows,
  renameWords,
} from './plan-deck-draft';

const ids = (status: Parameters<typeof planMenuRows>[0], hasLive = false) =>
  planMenuRows(status, hasLive).map((r) => r.id);
const version = (n: number, status: PlanSummary['status']): PlanSummary => ({
  id: `p${n}`,
  version: n,
  title: null,
  status,
  targets: { kcal: 1890, proteinG: 150, carbsG: 160, fatG: 72, fiberG: 28 },
  publishedAt: status === 'PUBLISHED' ? '2026-08-06T09:00:00+05:00' : null,
});

describe('the More menu rows (design 5.7, 17.4)', () => {
  it('a draft of a client with no live plan: rename, new meals, discard in red', () => {
    expect(planMenuRows('DRAFT', false)).toEqual([
      { id: 'rename', icon: 'edit', label: 'Rename the plan' },
      {
        id: 'meals',
        icon: 'swap',
        label: 'New meals for the whole draft',
        small: 'Keeps the targets and the rules',
      },
      { id: 'discard', icon: 'x', label: 'Discard this draft', danger: true },
    ]);
  });
  it('a draft next to a live plan: the PDF of the live one, before discard (O849)', () => {
    expect(ids('DRAFT', true)).toEqual(['rename', 'meals', 'pdf', 'discard']);
    expect(planMenuRows('DRAFT', true)[2]).toEqual({
      id: 'pdf',
      icon: 'dl',
      label: 'Download as PDF',
      small: 'The version the client follows',
    });
  });
  it('needs review: discard is off and says why', () => {
    expect(planMenuRows('NEEDS_REVIEW', false)[1]).toEqual({
      id: 'discard',
      icon: 'x',
      label: 'Discard this draft',
      small: 'Only a draft can be discarded',
      disabled: true,
    });
  });
  it('a live plan: a new draft and the PDF, nothing that edits a draft', () => {
    expect(planMenuRows('PUBLISHED', true)[0]).toEqual({
      id: 'newdraft',
      icon: 'edit',
      label: 'Start a new draft',
      small: "The same meals, refitted to today's targets",
    });
    expect(ids('PUBLISHED', true)).toEqual(['newdraft', 'pdf']);
  });
  it('a replaced plan or no plan on the page: no row', () => {
    expect(ids('SUPERSEDED')).toEqual([]);
    expect(ids(null)).toEqual([]);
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

describe('new meals that could not be made (10.2 item 7): the old ones stay', () => {
  it.each([
    [409, 'PLAN_CHANGED'],
    [422, 'PLAN_NOT_EDITABLE'],
    [404, 'NOT_FOUND'],
  ])('%s %s: the plan moved on, so it is read again', (status, code) => {
    expect(newMealsFailure(new ApiError(status, code, 'x'))).toEqual({
      kind: 'failed',
      line: 'This plan was changed somewhere else, so it was loaded again.',
      reread: true,
    });
  });
  it('the safety gate asks for a reason', () => {
    expect(
      newMealsFailure(new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'PREGNANCY')),
    ).toEqual({
      kind: 'gate',
      line: 'A plan is not built by itself for a client who is pregnant. Your reason is kept in the audit log.',
    });
  });
  it('foods that cannot reach the targets say so, with nothing about the goal, which this draft does not follow', () => {
    expect(newMealsFailure(new ApiError(422, 'SOLVER_FAILED', 'x'))).toEqual({
      kind: 'failed',
      line: "The allowed foods cannot reach this goal's targets inside the portion limits. Try again for a different mix.",
      reread: false,
    });
  });
  it('a refusal says its title; a lost answer has the plan read again, as the meals may be there', () => {
    expect(
      newMealsFailure(
        new ApiError(429, 'QUOTA_EXCEEDED', 'Monthly plan generation quota exceeded'),
      ),
    ).toEqual({
      kind: 'failed',
      line: 'Monthly plan generation quota exceeded.',
      reread: false,
    });
    expect(newMealsFailure(new TypeError('Failed to fetch'))).toEqual({
      kind: 'failed',
      line: 'The connection dropped before the draft arrived. Try again.',
      reread: true,
    });
  });
});
