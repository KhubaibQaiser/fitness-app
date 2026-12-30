// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
import { needsReason, REASON_SHORT, reasonLine } from './plan-deck-reason';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
const { usePlanDeckReasonSheet } = await import('./use-plan-deck-reason-sheet');

const send = vi.fn();
const hook = () => {
  const model = render(() => usePlanDeckReasonSheet<string>(send));
  commit();
  return model;
};
const gate = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'MEDICAL_RESTRICTION');
const words = { line: 'Why.', actLabel: 'Override and add' };

beforeEach(() => {
  resetRuntime();
  send.mockReset();
});

describe('when a reason is asked', () => {
  it('only for the refusal that asks for one', () => {
    expect(needsReason(gate)).toBe(true);
    expect(needsReason(new ApiError(403, 'FORBIDDEN', 'x'))).toBe(false);
    expect(needsReason(new TypeError('dropped'))).toBe(false);
  });
  it.each([
    ['MEDICAL_RESTRICTION', 'a client with a medical restriction'],
    ['UNDER_16, PREGNANCY', 'a client under 16 who is pregnant'],
    ['SOMETHING_NEW', 'this client'],
    [undefined, 'this client'],
  ])('names why, in the words of the thing asked for: %s', (detail, who) => {
    expect(reasonLine('A snack is not added', detail)).toBe(
      `A snack is not added by itself for ${who}. Your reason is kept in the audit log.`,
    );
  });
});

describe('the reason box', () => {
  it('stays shut until it is asked for, then shows the words it was given', () => {
    expect(hook().open).toBe(false);
    hook().ask('snack', words);
    expect(hook()).toMatchObject({ open: true, ...words, value: '', error: '' });
  });
  it('a short reason is an error on the field, which takes the focus; nothing is sent', () => {
    hook().ask('snack', words);
    const box = hook();
    const field = document.createElement('textarea');
    const focus = vi.spyOn(field, 'focus');
    box.fieldRef.current = field;
    box.set('  ok  ');
    hook().act();
    expect(hook()).toMatchObject({ open: true, error: REASON_SHORT });
    expect(focus).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
    hook().set('ok n');
    expect(hook().error).toBe('');
  });
  it('sends the trimmed reason once with what it was asked for, and shuts', () => {
    hook().ask('snack', words);
    hook().set('  Cleared by a doctor ');
    hook().act();
    hook().act();
    expect(send.mock.calls).toEqual([['snack', 'Cleared by a doctor']]);
    expect(hook()).toMatchObject({ open: false, ...words });
  });
  it('asks each time: the last reason is gone after it was sent and after Cancel', () => {
    hook().ask('snack', words);
    hook().set('Cleared by a doctor');
    hook().close();
    expect(hook().open).toBe(false);
    hook().act();
    expect(send).not.toHaveBeenCalled();
    hook().ask('meal', words);
    expect(hook().value).toBe('');
  });
});
