import { ApiError } from '@gymos/contracts';

/**
 * A coach's note as stored text (design 10.2 item 1, shared 9.26): the API keeps `body` as plain text, so the
 * rich text field writes a small Markdown subset and every note is read back through `parseNote` into plain parts
 * that React renders as text. Lines; a line `- x` is a bulleted item and `1. x` a numbered one; `**x**` bold,
 * `*x*` italic; `[label](address)` a link when the address is http, https or mailto (the owner's ruling,
 * 2026-12-11); a backslash keeps the next character as text. Nothing else is formatting: no HTML.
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

export type NoteInline = { text: string; bold: boolean; italic: boolean; href?: string };

// The same rule as the API's `isSafeLink` (`packages/modules/src/coaching/note-body.ts`), which app can't import.
const ENTITY = /&(#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/i;
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;

/** A link address a reader may open: one token, parsed by `new URL()`, scheme http, https or mailto. */
export const isSafeLink = (href: string): boolean => {
  if (href === '' || /[\s\\<>"']/.test(href) || ENTITY.test(href) || CONTROL.test(href))
    return false;
  if (!/^(https?:\/\/|mailto:)/i.test(href)) return false;
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(href).protocol);
  } catch {
    // An address `new URL()` can't parse is shown as text, on purpose.
    return false;
  }
};

/** What a click on a note's link does: the first shows the address, the second opens it if still safe. */
export const linkClick = (revealed: boolean, href: string): 'reveal' | 'open' | 'block' =>
  !revealed ? 'reveal' : isSafeLink(href) ? 'open' : 'block';

// `[label](address)` with one level of parentheses in the address, as Markdown allows.
const LINK = /^\[((?:\\.|[^\]\\\n])*)\]\(([^\s()]*(?:\([^\s()]*\)[^\s()]*)*)\)/;
export type NoteBlock =
  | { kind: 'line'; parts: NoteInline[] }
  | { kind: 'blank' }
  | { kind: 'ul' | 'ol'; items: NoteInline[][] };

type Token = { mark: '**' | '*' } | { text: string; href?: string };

/** One line's inline parts; a mark with no partner in its line stays as text (an older plain note's lone star). */
const inline = (line: string): NoteInline[] => {
  const tokens: Token[] = [];
  let text = '';
  for (let i = 0; i < line.length; i += 1) {
    const ch = line.charAt(i);
    if (ch === '\\' && i + 1 < line.length) {
      text += line.charAt(i + 1);
      i += 1;
    } else if (ch === '[' && LINK.test(line.slice(i))) {
      const [all = '', label = '', href = ''] = LINK.exec(line.slice(i)) ?? [];
      if (!isSafeLink(href)) {
        text += all;
      } else {
        if (text !== '') tokens.push({ text });
        text = '';
        tokens.push({ text: label.replace(/\\(.)/g, '$1') || href, href });
      }
      i += all.length - 1;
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
    if (t.href !== undefined) parts.push({ text: t.text, bold, italic, href: t.href });
    else if (last?.bold === bold && last.italic === italic && last.href === undefined)
      last.text += t.text;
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

/**
 * What a paste may add: only as much as fits under the limit (`used` is what the note already holds, minus any
 * selected text the paste replaces). A cut paste says so; a surrogate pair is never split.
 */
export const fitPaste = (text: string, used: number): { text: string; cut: boolean } => {
  const room = Math.max(0, NOTE_MAX - used);
  if (text.length <= room) return { text, cut: false };
  let out = text.slice(0, room);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return { text: out, cut: true };
};

/**
 * A browser formatting shortcut the toolbar does not offer (Bold and Italic stay): underline, link, strike,
 * alignment, list and indent keys. Undo, redo and the rest are left alone.
 */
export const blockedKey = (e: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
}): boolean => {
  if (!e.metaKey && !e.ctrlKey) return false;
  const k = e.key.toLowerCase();
  if (k === 'u' || k === 'k' || k === '[' || k === ']') return true;
  return e.shiftKey && 'xlerj789'.includes(k);
};

/** An editing input the toolbar does not offer: any formatting but Bold and Italic, a drop and a link. */
export const blockedInput = (inputType: string): boolean =>
  inputType.startsWith('format')
    ? inputType !== 'formatBold' && inputType !== 'formatItalic'
    : inputType === 'insertFromDrop' || inputType === 'insertLink';

/** The API refused the note's text (raw HTML, an unsafe link or a control character), so a retry won't help. */
export const isRefusedNote = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 422 && error.code === 'NOTE_REFUSED';

/** The log context for a failed save: the operation, client, status and code, never the note's text. */
export const noteFailure = (clientId: string, error: unknown) => {
  const api = error instanceof ApiError ? error : null;
  return {
    operation: 'create note',
    clientId,
    status: api?.status ?? null,
    code: api?.code ?? null,
    cause: error,
  };
};
