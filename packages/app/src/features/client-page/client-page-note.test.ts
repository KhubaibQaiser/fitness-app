import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import {
  blockedInput,
  blockedKey,
  fitPaste,
  NOTE_MAX,
  noteFailure,
  noteMarkdown,
  parseNote,
  type NoteNode,
} from './client-page-note';

/** A tiny stand-in for the DOM the rich text area holds (the tests run without a browser). */
const t = (text: string): NoteNode => ({
  nodeType: 3,
  nodeName: '#text',
  nodeValue: text,
  childNodes: [],
});
const el = (name: string, ...kids: NoteNode[]): NoteNode => ({
  nodeType: 1,
  nodeName: name,
  nodeValue: null,
  childNodes: kids,
});
const area = (...kids: NoteNode[]) => el('SECTION', ...kids);

describe('noteMarkdown: the rich text area to the stored text (shared 9.26)', () => {
  it('keeps bold, italic and line breaks', () => {
    expect(
      noteMarkdown(
        area(t('Slept '), el('B', t('badly')), el('DIV', t('Ate '), el('I', t('well')))),
      ),
    ).toBe('Slept **badly**\nAte *well*');
  });
  it('keeps both lists, one item per line', () => {
    expect(
      noteMarkdown(
        area(
          t('Plan'),
          el('UL', el('LI', t('Walk')), el('LI', el('STRONG', t('Sleep')))),
          el('OL', el('LI', t('Weigh')), el('LI', t('Log'))),
        ),
      ),
    ).toBe('Plan\n- Walk\n- **Sleep**\n1. Weigh\n2. Log');
  });
  it('drops every other element to its text, and empty blocks to one blank line', () => {
    expect(
      noteMarkdown(
        area(
          t('A'),
          el('DIV', el('BR')),
          el('DIV', el('BR')),
          el('DIV', el('A', t('link')), el('SPAN', t(' text')), el('SCRIPT', t(''))),
        ),
      ),
    ).toBe('A\n\nlink text');
  });
  it('escapes what would read as formatting in the typed text', () => {
    expect(
      noteMarkdown(area(t('2*3 \\ x'), el('DIV', t('- not a list')), el('DIV', t('3. nor this')))),
    ).toBe('2\\*3 \\\\ x\n\\- not a list\n3\\. nor this');
  });
  it("keeps the editor's hard spaces as plain spaces", () => {
    expect(noteMarkdown(area(t('Slept\u00a0'), el('B', t('badly'))))).toBe('Slept **badly**');
  });
  it('an empty or blank area is empty; bold around nothing adds nothing', () => {
    expect(noteMarkdown(area())).toBe('');
    expect(noteMarkdown(area(el('DIV', el('BR')), t('  '), el('B', t(' '))))).toBe('');
  });
  it("the limit is the API's 4000 characters", () => {
    expect(NOTE_MAX).toBe(4000);
  });
});

describe('parseNote: the stored text to safe parts (shared 9.26, the note body)', () => {
  it('reads what noteMarkdown writes', () => {
    expect(parseNote('Slept **badly**\n- Walk\n- *Sleep*\n1. Weigh')).toEqual([
      {
        kind: 'line',
        parts: [
          { text: 'Slept ', bold: false, italic: false },
          { text: 'badly', bold: true, italic: false },
        ],
      },
      {
        kind: 'ul',
        items: [
          [{ text: 'Walk', bold: false, italic: false }],
          [{ text: 'Sleep', bold: false, italic: true }],
        ],
      },
      { kind: 'ol', items: [[{ text: 'Weigh', bold: false, italic: false }]] },
    ]);
  });
  it('round-trips escaped characters as plain text', () => {
    const md = noteMarkdown(area(t('2*3 \\ x'), el('DIV', t('- not a list'))));
    expect(parseNote(md)).toEqual([
      { kind: 'line', parts: [{ text: '2*3 \\ x', bold: false, italic: false }] },
      { kind: 'line', parts: [{ text: '- not a list', bold: false, italic: false }] },
    ]);
  });
  it('an older plain note with a lone star keeps it as text', () => {
    expect(parseNote('Rated 5* today')).toEqual([
      { kind: 'line', parts: [{ text: 'Rated 5* today', bold: false, italic: false }] },
    ]);
  });
  it('markup in a note stays text: nothing is read as HTML or a link', () => {
    expect(parseNote('<img src=x onerror=alert(1)> [a](javascript:x)')).toEqual([
      {
        kind: 'line',
        parts: [
          { text: '<img src=x onerror=alert(1)> [a](javascript:x)', bold: false, italic: false },
        ],
      },
    ]);
  });
  it('keeps one blank line', () => {
    expect(parseNote('A\n\nB').map((b) => b.kind)).toEqual(['line', 'blank', 'line']);
  });
});

describe('fitPaste: a paste never takes the note past the limit', () => {
  it('keeps all of a paste that fits', () => {
    expect(fitPaste('abc', 10)).toEqual({ text: 'abc', cut: false });
  });
  it('keeps only what fits and says it cut', () => {
    expect(fitPaste('abcdef', NOTE_MAX - 2)).toEqual({ text: 'ab', cut: true });
  });
  it('a huge paste is cut to the limit', () => {
    const r = fitPaste('x'.repeat(5_000_000), 0);
    expect(r.text.length).toBe(NOTE_MAX);
    expect(r.cut).toBe(true);
  });
  it('a full note takes nothing, and never splits a surrogate pair', () => {
    expect(fitPaste('abc', NOTE_MAX)).toEqual({ text: '', cut: true });
    expect(fitPaste('a😀', NOTE_MAX - 2).text).toBe('a');
  });
});

describe('what the editor refuses: nothing the toolbar does not offer', () => {
  const key = (k: string, o: Record<string, boolean> = {}) => ({
    key: k,
    metaKey: true,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...o,
  });
  it('blocks underline and the other browser shortcuts, leaves bold, italic and undo', () => {
    expect(blockedKey(key('u'))).toBe(true);
    expect(blockedKey(key('U', { metaKey: false, ctrlKey: true }))).toBe(true);
    expect(blockedKey(key('x', { shiftKey: true }))).toBe(true);
    expect(blockedKey(key('b'))).toBe(false);
    expect(blockedKey(key('i'))).toBe(false);
    expect(blockedKey(key('z'))).toBe(false);
    expect(blockedKey(key('z', { shiftKey: true }))).toBe(false);
    expect(blockedKey(key('u', { metaKey: false }))).toBe(false);
  });
  it('blocks formatting and drop inputs, leaves bold, italic, lists and typing', () => {
    for (const t of [
      'formatUnderline',
      'formatStrikeThrough',
      'formatFontName',
      'insertFromDrop',
      'insertLink',
    ])
      expect(blockedInput(t)).toBe(true);
    for (const t of [
      'formatBold',
      'formatItalic',
      'insertText',
      'insertUnorderedList',
      'insertFromPaste',
    ])
      expect(blockedInput(t)).toBe(false);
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
