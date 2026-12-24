import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import {
  counterWords,
  editorHtml,
  hasWords,
  isOtherFormatKey,
  isSameText,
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
  const KEPT = 'Everything you wrote is still here.';
  const NOT_SAVED = 'The instructions weren’t saved.';
  const MAYBE_SAVED = 'The instructions may not be saved.';
  const api = (status: number) => new ApiError(status, 'CODE', 'Title.');
  const lost = saveFailure(new TypeError('Failed to fetch'), { sent: true, before: null });

  it('shows the server’s own words for a refused text', () => {
    const refused = new ApiError(422, 'INSTRUCTIONS_REFUSED', 'Take that out.');
    expect(saveFailure(refused, { sent: true, before: null })).toEqual({
      title: NOT_SAVED,
      sentence: 'Take that out.',
      refused: true,
      unsure: false,
    });
  });
  it.each([
    ['a lost connection', new TypeError('Failed to fetch')],
    ['a time limit', new DOMException('Too late', 'TimeoutError')],
    ['502', api(502)],
    ['504', api(504)],
  ])('may be saved when no answer came: %s', (_, error) => {
    expect(saveFailure(error, { sent: true, before: null })).toEqual({
      title: MAYBE_SAVED,
      sentence: `The server didn’t answer. ${KEPT}`,
      refused: false,
      unsure: true,
    });
  });
  it.each([500, 501, 503, 599])('may be saved after a server error: %d', (status) => {
    expect(saveFailure(api(status), { sent: true, before: null })).toEqual({
      title: MAYBE_SAVED,
      sentence: `Something went wrong on the server. ${KEPT}`,
      refused: false,
      unsure: true,
    });
  });
  it.each([400, 401, 403, 404, 408, 409, 429])('is not saved after a clear no: %d', (status) => {
    expect(saveFailure(api(status), { sent: true, before: null })).toEqual({
      title: NOT_SAVED,
      sentence: `The server didn’t save them. ${KEPT}`,
      refused: false,
      unsure: false,
    });
  });
  it('is not saved when it was pressed offline', () => {
    expect(saveFailure(new TypeError('offline'), { sent: false, before: null })).toEqual({
      title: NOT_SAVED,
      sentence: `The connection dropped. ${KEPT}`,
      refused: false,
      unsure: false,
    });
  });
  it('stays unsure when the next try says nothing about the lost one', () => {
    for (const status of [401, 403, 408, 429])
      expect(saveFailure(api(status), { sent: true, before: lost })).toBe(lost);
    expect(saveFailure(new TypeError('offline'), { sent: false, before: lost })).toBe(lost);
  });
  it('takes a clear no for the same text as the answer', () => {
    for (const status of [400, 422])
      expect(saveFailure(api(status), { sent: true, before: lost }).title).toBe(NOT_SAVED);
  });
  it('does not turn unsure after a try that was not lost', () => {
    const before = saveFailure(api(429), { sent: true, before: null });
    expect(saveFailure(api(401), { sent: true, before }).title).toBe(NOT_SAVED);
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
  it('is the same text when both have no words', () => {
    expect(isSameText('<br>', '')).toBe(true);
    expect(isSameText('<p>a</p>', '<p>a</p>')).toBe(true);
    expect(isSameText('<p>a</p>', '<p><b>a</b></p>')).toBe(false);
    expect(isSameText('<p>a</p>', '')).toBe(false);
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
