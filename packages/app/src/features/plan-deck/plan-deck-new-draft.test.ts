import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { newDraftLine, newDraftRefusal } from './plan-deck-new-draft';

const answer = (status: number, code: string, detail?: string) =>
  new ApiError(status, code, 'This version is not live', detail);
const UNREACHED = "The draft wasn't made: couldn't reach the server.";
const MAYBE = 'The draft may not have been made: no answer came back.';

describe('the line on a new draft', () => {
  it('counts what could not be refitted and what holds a forbidden food', () => {
    expect(newDraftLine(2, 2)).toBe(
      '2 options could not be refitted and are marked out of range. 2 options hold a food this client may no longer eat.',
    );
    expect(newDraftLine(1, 0)).toBe('1 option could not be refitted and is marked out of range.');
    expect(newDraftLine(0, 1)).toBe('1 option holds a food this client may no longer eat.');
    expect(newDraftLine(0, 0)).toBeNull();
  });
});

describe('a new draft that was not made', () => {
  it('a request with no answer may have been made (O834)', () => {
    for (const error of [new TypeError('Failed to fetch'), answer(504, 'UNKNOWN')])
      expect(newDraftRefusal(error, true)).toEqual({ kind: 'line', line: MAYBE, retry: true });
  });
  it('a request that never left was surely not made', () => {
    expect(newDraftRefusal(new TypeError('Failed to fetch'), false)).toEqual({
      kind: 'line',
      line: UNREACHED,
      retry: true,
    });
  });
  it('opens the draft that already exists', () => {
    expect(newDraftRefusal(answer(409, 'DRAFT_EXISTS', 'planId=p4'), true)).toEqual({
      kind: 'exists',
      planId: 'p4',
    });
  });
  it('a plan that moved on is read again', () => {
    for (const code of ['PLAN_NOT_LIVE', 'PLAN_CHANGED', 'PLAN_NOT_FOUND'])
      expect(newDraftRefusal(answer(409, code), true)).toEqual({ kind: 'moved' });
  });
  it('asks for the medical reason', () => {
    expect(newDraftRefusal(answer(403, 'BLOCKED_REQUIRES_OVERRIDE', 'PREGNANCY'), true)).toEqual({
      kind: 'gate',
      line: 'A new draft is not started by itself for a client who is pregnant. Your reason is kept in the audit log.',
    });
  });
  it('says the other refusals with the words the page already has', () => {
    expect(newDraftRefusal(answer(422, 'NO_ACTIVE_GOAL'), true)).toEqual({
      kind: 'line',
      line: 'A plan starts with a goal. Targets and plans are worked out from it.',
      retry: false,
    });
    expect(newDraftRefusal(answer(422, 'MEAL_COUNT_UNKNOWN'), true)).toEqual({
      kind: 'line',
      line: 'This version is not live.',
      retry: true,
    });
    expect(newDraftRefusal(answer(500, 'INTERNAL'), true)).toEqual({
      kind: 'line',
      line: "The server didn't make the draft. Try again.",
      retry: true,
    });
  });
});
