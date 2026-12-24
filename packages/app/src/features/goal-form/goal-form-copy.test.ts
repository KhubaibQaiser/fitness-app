import { describe, expect, it } from 'vitest';
import { GOAL_FORM_NO_DOB, goalFormPaceHint } from './goal-form-copy';

const TODAY = new Date('2026-12-20T09:00:00Z');

describe('the goal form without a date of birth (O464, #595)', () => {
  it('asks for the date of birth where the pace slider would be', () => {
    expect(goalFormPaceHint(null, TODAY)).toBe(GOAL_FORM_NO_DOB);
    expect(goalFormPaceHint('2026-11-01', TODAY)).toBe(GOAL_FORM_NO_DOB);
    expect(GOAL_FORM_NO_DOB).toBe("Add the client's date of birth to set a calorie target.");
  });

  it('says nothing there when the client has a real age', () => {
    expect(goalFormPaceHint('1994-03-12', TODAY)).toBeUndefined();
  });
});
