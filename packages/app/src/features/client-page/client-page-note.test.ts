import { describe, expect, it } from 'vitest';
import { NOTE_MAX, noteMarkdown, parseNote, type NoteNode } from './client-page-note';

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
