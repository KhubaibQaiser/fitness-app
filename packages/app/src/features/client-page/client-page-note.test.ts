import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import {
  blockLinkAuxClick,
  editorNoteHtml,
  isPlainNote,
  isRefusedNote,
  isSafeLink,
  LINK_BAD,
  linkClick,
  linkProblem,
  NOTE_MAX,
  noteFailure,
  noteFailureWords,
  noteText,
} from './client-page-note';

describe('the stored note (HTML cleaned by the API, ruling 2026-12-11)', () => {
  it("the limit is the API's", () => {
    expect(NOTE_MAX).toBe(4000);
  });
  it('a note without the kept tags is an older plain note', () => {
    expect(isPlainNote('Slept **badly**\n- walk')).toBe(true);
    expect(isPlainNote('a < b')).toBe(true);
    expect(isPlainNote('<p>x</p>')).toBe(false);
    expect(isPlainNote('x<br>y')).toBe(false);
  });
  it('noteText reads a note as plain lines', () => {
    expect(
      noteText(
        '<p><b>Good</b> week &amp; <a href="https://x.io">guide</a></p><ul><li>a</li><li>b &lt;3</li></ul>',
      ),
    ).toBe('Good week & guide\na\nb <3');
    expect(noteText('<p>a&#160;b&#x41;</p>')).toBe('a\u00a0bA');
    expect(noteText('Plain &amp; old')).toBe('Plain &amp; old');
  });
  it("editorNoteHtml drops the editor's wrapper only", () => {
    expect(editorNoteHtml('<html><p>x</p></html>')).toBe('<p>x</p>');
    expect(editorNoteHtml('<p>x</p>')).toBe('<p>x</p>');
  });
});

describe('isSafeLink and linkProblem: what the link form accepts', () => {
  it.each(['https://x.io/a?b=1&c=2', 'http://x.io', 'mailto:c@x.io', 'HTTPS://X.IO'])(
    'accepts %s',
    (a) => {
      expect(isSafeLink(a)).toBe(true);
      expect(linkProblem(a)).toBe('');
    },
  );
  it.each([
    '',
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' https://x.io',
    'java\tscript:x',
    'data:text/html,hi',
    'vbscript:x',
    '/relative',
    '//x.io',
    'x.io',
    'tel:123',
    'https://x.io/\u0000',
  ])('refuses %j', (a) => {
    expect(isSafeLink(a)).toBe(false);
    expect(linkProblem(a)).toBe(LINK_BAD);
  });
});

describe('noteFailure: the log context for a failed save', () => {
  it('has the operation, client, status and code, and never the note', () => {
    const c = noteFailure('c1', new ApiError(503, 'UNAVAILABLE', 'Down'));
    expect(c).toMatchObject({
      operation: 'create note',
      clientId: 'c1',
      status: 503,
      code: 'UNAVAILABLE',
    });
    expect(Object.keys(c)).not.toContain('body');
  });
  it('a non API error has no status or code', () => {
    expect(noteFailure('c1', new TypeError('x'))).toMatchObject({ status: null, code: null });
  });
});

describe('linkClick: the first click shows the address, the second opens it (ruling 2026-12-11)', () => {
  it('reveals first, then opens a safe address', () => {
    expect(linkClick(false, 'https://x.io')).toBe('reveal');
    expect(linkClick(true, 'https://x.io')).toBe('open');
  });
  it('checks the scheme again when opening', () => {
    expect(linkClick(true, 'javascript:alert(1)')).toBe('block');
    expect(linkClick(true, 'data:text/html,hi')).toBe('block');
  });
});

describe('isRefusedNote: the API refused the note itself, not the connection', () => {
  it('is true only for the 422 NOTE_REFUSED problem', () => {
    expect(isRefusedNote(new ApiError(422, 'NOTE_REFUSED', 'x'))).toBe(true);
    expect(isRefusedNote(new ApiError(422, 'VALIDATION_FAILED', 'x'))).toBe(false);
    expect(isRefusedNote(new ApiError(503, 'UNAVAILABLE', 'x'))).toBe(false);
    expect(isRefusedNote(new TypeError('x'))).toBe(false);
  });
});

describe('what the sheet says when a note is not confirmed (O577)', () => {
  const NOT_SAVED = "Couldn't save the note. Check your connection, then save again.";
  it.each([
    ['the connection dropped', new TypeError('Failed to fetch')],
    ['the time ran out', new DOMException('signal timed out', 'TimeoutError')],
    ['a gateway answered 502', new ApiError(502, 'UNKNOWN', 'Bad Gateway')],
    ['a gateway answered 504', new ApiError(504, 'UNKNOWN', 'Gateway Timeout')],
  ])('no answer after sending (%s): it may be saved', (_name, error) => {
    expect(noteFailureWords(error, true)).toBe(
      "The server didn't answer. The note may be saved. Look at the notes before you save it again.",
    );
  });
  it('a note that never left the device was not saved', () => {
    expect(noteFailureWords(null, false)).toBe(NOT_SAVED);
    expect(noteFailureWords(new Error('The editor gave no text'), false)).toBe(NOT_SAVED);
  });
  it.each([500, 503])('a %i: it may be saved (O587)', (status) => {
    expect(noteFailureWords(new ApiError(status, 'INTERNAL', 'x'), true)).toBe(
      'Something went wrong on the server. The note may be saved. Look at the notes before you save it again.',
    );
  });
  it('the words stay when the next try is refused, offline or never sent (O587)', () => {
    const lost = noteFailureWords(new TypeError('Failed to fetch'), true);
    expect(noteFailureWords(new ApiError(401, 'AUTH_REQUIRED', 'x'), true, lost)).toBe(lost);
    expect(noteFailureWords(new ApiError(429, 'TOO_MANY', 'x'), true, lost)).toBe(lost);
    expect(noteFailureWords(null, false, lost)).toBe(lost);
    expect(noteFailureWords(null, false, NOT_SAVED)).toBe(NOT_SAVED);
    expect(noteFailureWords(new ApiError(422, 'NOTE_REFUSED', 'x'), true, lost)).toBe(
      'Use only http, https or mailto links. Then save.',
    );
  });
  it('a refusal keeps its words', () => {
    expect(noteFailureWords(new ApiError(429, 'TOO_MANY', 'x'), true)).toBe(NOT_SAVED);
    expect(noteFailureWords(new ApiError(422, 'NOTE_REFUSED', 'x'), true)).toBe(
      'Use only http, https or mailto links. Then save.',
    );
  });
});

describe('blockLinkAuxClick', () => {
  const event = (target: unknown) => {
    const e = {
      target,
      defaultPrevented: false,
      preventDefault: () => {
        e.defaultPrevented = true;
      },
    };
    return e;
  };
  it('cancels a middle-click on a link', () => {
    const e = event({ closest: (sel: string) => (sel === 'a' ? {} : null) });
    blockLinkAuxClick(e);
    expect(e.defaultPrevented).toBe(true);
  });
  it('leaves other targets alone', () => {
    const e = event({ closest: () => null });
    blockLinkAuxClick(e);
    expect(e.defaultPrevented).toBe(false);
  });
});
