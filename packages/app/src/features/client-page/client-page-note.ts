/**
 * A coach's note as stored text (design 10.2 item 1, shared 9.26): the API keeps `body` as plain text, so the
 * rich text field writes a small Markdown subset and every note is read back through `parseNote` into plain parts
 * that React renders as text. Lines; a line `- x` is a bulleted item and `1. x` a numbered one; `**x**` bold,
 * `*x*` italic; a backslash keeps the next character as text. Nothing else is formatting: no HTML, no links.
 */

/** The API's limit on a note's body (`apps/api/src/schemas.ts`, `noteBody`). */
export const NOTE_MAX = 4000;

/** The part of a DOM node the writer reads, so it runs (and is tested) without a browser. */
export type NoteNode = {
  nodeType: number;
  nodeName: string;
  nodeValue: string | null;
  childNodes: ArrayLike<NoteNode>;
};

const TEXT = 3;
const ELEMENT = 1;
/** Marks a line the writer made a list item, so only typed text is escaped at a line's start. */
const ITEM = '\u0000';
/** A block's edge: a line break unless the text already starts a line (so two blocks do not leave a blank). */
const EDGE = '\u0001';

const kids = (n: NoteNode): NoteNode[] => Array.from(n.childNodes);

// Control characters are dropped (the markers above are two of them).
const escapeText = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b-\u001f]/g, '')
    // The editor writes a space at a line's end or beside another as a hard space.
    .replace(/\u00a0/g, ' ')
    .replace(/[\\*]/g, '\\$&');

/** Wraps each line of `inner` that has words in `mark`; blank formatting adds nothing. */
const wrap = (mark: string, inner: string) =>
  inner
    .split('\n')
    .map((line) => (line.trim() === '' ? line : `${mark}${line}${mark}`))
    .join('\n');

const write = (n: NoteNode): string => {
  if (n.nodeType === TEXT) return escapeText(n.nodeValue ?? '');
  if (n.nodeType !== ELEMENT) return '';
  const inner = () => kids(n).map(write).join('');
  switch (n.nodeName) {
    case 'BR':
      return '\n';
    case 'B':
    case 'STRONG':
      return wrap('**', inner());
    case 'I':
    case 'EM':
      return wrap('*', inner());
    case 'UL':
    case 'OL': {
      const items = kids(n).filter((k) => k.nodeName === 'LI');
      return `${EDGE}${items
        .map((li, i) => {
          const text = write(li)
            .replace(/[\n\u0001]+/g, ' ')
            .trim();
          return `${ITEM}${n.nodeName === 'UL' ? '-' : `${i + 1}.`} ${text}`;
        })
        .join('\n')}${EDGE}`;
    }
    case 'DIV':
    case 'P':
      return `${EDGE}${inner()}${EDGE}`;
    case 'SCRIPT':
    case 'STYLE':
      return '';
    default:
      return inner();
  }
};

/**
 * The rich text area's contents as the stored text: bold, italic, both lists and line breaks kept, every other
 * element dropped to its text (shared 9.26), runs of blank lines kept as one. Empty when it has no words.
 */
export const noteMarkdown = (root: NoteNode): string => {
  let text = '';
  for (const ch of kids(root).map(write).join(''))
    if (ch !== EDGE) text += ch;
    else if (text !== '' && !text.endsWith('\n')) text += '\n';
  const lines = text.split('\n').map((line) => line.replace(/\s+$/, ''));
  const out: string[] = [];
  for (const line of lines) {
    const blank = line.replace(/\*/g, '').trim() === '';
    if (blank) {
      if (out.length > 0 && out.at(-1) !== '') out.push('');
      continue;
    }
    out.push(
      line.startsWith(ITEM)
        ? line.slice(1)
        : line.replace(
            /^(\s*)(-|\d+\.)(\s)/,
            (_: string, a: string, m: string, b: string) =>
              `${a}${m === '-' ? '\\-' : m.replace('.', '\\.')}${b}`,
          ),
    );
  }
  while (out.at(-1) === '') out.pop();
  return out.join('\n');
};

export type NoteInline = { text: string; bold: boolean; italic: boolean };
export type NoteBlock =
  | { kind: 'line'; parts: NoteInline[] }
  | { kind: 'blank' }
  | { kind: 'ul' | 'ol'; items: NoteInline[][] };

type Token = { mark: '**' | '*' } | { text: string };

/** One line's inline parts; a mark with no partner in its line stays as text (an older plain note's lone star). */
const inline = (line: string): NoteInline[] => {
  const tokens: Token[] = [];
  let text = '';
  for (let i = 0; i < line.length; i += 1) {
    const ch = line.charAt(i);
    if (ch === '\\' && i + 1 < line.length) {
      text += line.charAt(i + 1);
      i += 1;
    } else if (ch === '*') {
      if (text !== '') tokens.push({ text });
      text = '';
      const double = line[i + 1] === '*';
      tokens.push({ mark: double ? '**' : '*' });
      if (double) i += 1;
    } else text += ch;
  }
  if (text !== '') tokens.push({ text });
  // A mark that cannot pair (an odd last one of its kind) is text.
  for (const mark of ['**', '*'] as const) {
    const at = tokens.flatMap((t, i) => ('mark' in t && t.mark === mark ? [i] : []));
    const odd = at.at(-1);
    if (at.length % 2 === 1 && odd !== undefined) tokens[odd] = { text: mark };
  }
  const parts: NoteInline[] = [];
  let bold = false;
  let italic = false;
  for (const t of tokens) {
    if ('mark' in t) {
      if (t.mark === '**') bold = !bold;
      else italic = !italic;
      continue;
    }
    const last = parts.at(-1);
    if (last?.bold === bold && last.italic === italic) last.text += t.text;
    else parts.push({ text: t.text, bold, italic });
  }
  return parts;
};

/** A stored note as blocks of plain parts (the note body, shared 9.26). An older plain note reads as its text. */
export const parseNote = (body: string): NoteBlock[] => {
  const blocks: NoteBlock[] = [];
  for (const line of body.split(/\r?\n/)) {
    const ul = /^\s*- (.*)$/.exec(line);
    const ol = ul === null ? /^\s*\d+\. (.*)$/.exec(line) : null;
    const item = ul ?? ol;
    if (item !== null) {
      const kind = ul === null ? 'ol' : 'ul';
      const last = blocks.at(-1);
      const parts = inline(item[1] ?? '');
      if (last?.kind === kind) last.items.push(parts);
      else blocks.push({ kind, items: [parts] });
    } else if (line.trim() === '') {
      if (blocks.length > 0 && blocks.at(-1)?.kind !== 'blank') blocks.push({ kind: 'blank' });
    } else blocks.push({ kind: 'line', parts: inline(line) });
  }
  while (blocks.at(-1)?.kind === 'blank') blocks.pop();
  return blocks;
};
