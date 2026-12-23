import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import {
  counterWords,
  editorHtml,
  hasWords,
  isOtherFormatKey,
  limitWords,
  saveFailure,
  wordCount,
} from './meal-instructions-copy';

describe('the limit', () => {
  it('counts the words the server counts, without the ends', () => {
    expect(wordCount('\n  Warm tone. \n')).toBe(10);
  });
  it('shows the counter from 1,800 and refuses only over 2,000', () => {
    expect(counterWords(1799)).toBe('');
    expect(counterWords(1800)).toBe('1,800 of 2,000 characters');
    expect(limitWords(2000)).toBe('');
    expect(limitWords(2038)).toBe('2,000 characters at most. Remove 38.');
  });
});

describe('a failed save', () => {
  it('shows the server’s own words for a refused text', () => {
    const refused = new ApiError(422, 'INSTRUCTIONS_REFUSED', 'Take that out.');
    expect(saveFailure(refused)).toEqual({ sentence: 'Take that out.', refused: true });
  });
  it('blames the connection only when no answer came', () => {
    expect(saveFailure(new TypeError('Failed to fetch')).sentence).toContain('connection dropped');
    const answered = saveFailure(new ApiError(500, 'INTERNAL', 'Internal error'));
    expect(answered.sentence).not.toContain('connection');
    expect(answered.refused).toBe(false);
  });
});

describe('the editor’s HTML', () => {
  it('loses the wrapper', () => {
    expect(editorHtml('<html><p>a</p></html>')).toBe('<p>a</p>');
  });
  it('has no words when only empty lines are left', () => {
    expect(hasWords('<br><p>&nbsp;</p>')).toBe(false);
    expect(hasWords('<ul><li>a</li></ul>')).toBe(true);
  });
});

describe('the formatting keys the field leaves out', () => {
  const key = (code: string, over: object = {}) =>
    isOtherFormatKey({
      code,
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      ...over,
    });
  it('blocks underline, strike, code, other lists and heading levels', () => {
    expect(key('KeyU')).toBe(true);
    expect(key('KeyX', { shiftKey: true })).toBe(true);
    expect(key('Digit7', { shiftKey: true })).toBe(true);
    expect(key('Digit1', { altKey: true })).toBe(true);
  });
  it('leaves bold, italic, copy, undo, redo, reload and typing alone', () => {
    for (const code of ['KeyB', 'KeyI', 'KeyC', 'KeyZ', 'KeyR']) expect(key(code)).toBe(false);
    expect(key('KeyZ', { shiftKey: true })).toBe(false);
    expect(key('KeyU', { metaKey: false })).toBe(false);
  });
});
