/**
 * A coach's note is stored as HTML (the owner's ruling, 2026-12-11: the react-native-enriched-html editor, cleaned
 * on the server with an allow-list). The editor's own sanitizing runs only on web, and any client can post any
 * text, so this is the trust boundary: every save is read token by token and written out again from scratch.
 * Only `p`, `br`, `b`, `strong`, `i`, `em`, `ul`, `ol`, `li` and `a href` survive, with every text run escaped;
 * any other tag is dropped and keeps its text (a raw-text element such as `script` loses its contents too); any
 * other attribute is dropped. A link whose address is not http, https or mailto refuses the whole note, so the
 * coach is told why instead of losing the link without a word.
 */

/** The API's limit on a note's body (`apps/api/src/schemas.ts`, `noteBody`), as stored. */
export const NOTE_BODY_MAX = 4000;

const NOTE_TAGS = new Set(['p', 'br', 'b', 'strong', 'i', 'em', 'ul', 'ol', 'li', 'a']);
// Elements whose contents are code or markup, not the coach's words.
const RAW = new Set([
  'script',
  'style',
  'template',
  'textarea',
  'title',
  'iframe',
  'noscript',
  'noembed',
  'noframes',
  'xmp',
  'plaintext',
]);
// C0 controls but tab, newline and carriage return; DEL and C1; bidi overrides and isolates (they can disguise text).
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f‪-‮⁦-⁩]/;
const ENTITY = /&(#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/iy;
const SCHEMES = new Set(['http:', 'https:', 'mailto:']);

/** A text run with every `<` and `>` escaped and every `&` that does not start an entity reference escaped. */
const escapeText = (s: string) =>
  s.replace(/[<>&]/g, (c, at: number) => {
    if (c !== '&') return c === '<' ? '&lt;' : '&gt;';
    ENTITY.lastIndex = at;
    return ENTITY.test(s) ? c : '&amp;';
  });

/** Numeric character references as a browser decodes them; a code point out of range (or NUL) becomes NUL. */
const decodeNumeric = (raw: string): string =>
  raw.replace(/&#x([0-9a-f]+);?|&#(\d+);?/gi, (_, hex?: string, dec?: string) => {
    const code = hex === undefined ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '\u0000';
  });

/**
 * An `href` value as the browser would read it, or null when it holds a named reference this can't decode
 * exactly (so what is checked is always what is stored).
 */
export const decodeReferences = (raw: string): string | null => {
  if (/&(?!#|(amp|quot|apos|lt|gt);)[a-z]/i.test(raw)) return null;
  return decodeNumeric(raw).replace(
    /&(amp|quot|apos|lt|gt);/gi,
    (_, n: string) => ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' })[n.toLowerCase()] ?? '',
  );
};

/** True when a reader may open the address: one token, an allowed scheme, parsed by `new URL()`. */
const isSafeHref = (href: string): boolean => {
  if (/[\s\\<>"'`]/.test(href) || CONTROL.test(href)) return false;
  if (!/^(https?:\/\/|mailto:)/i.test(href)) return false;
  try {
    return SCHEMES.has(new URL(href).protocol);
  } catch {
    // An address `new URL()` can't parse is refused on purpose: the caller answers 422.
    return false;
  }
};

type Tag = { end: number; name: string; closing: boolean; href: string | undefined };

/** The tag starting at `at` (a `<` followed by a letter or `/letter`), or null when it is never closed. */
const readTag = (s: string, at: number): Tag | null => {
  const closing = s[at + 1] === '/';
  const m = /^[a-z][^\s/>]*/i.exec(s.slice(at + (closing ? 2 : 1)));
  const name = (m?.[0] ?? '').toLowerCase();
  let i = at + (closing ? 2 : 1) + name.length;
  let href: string | undefined;
  for (;;) {
    while (i < s.length && /[\s/]/.test(s.charAt(i))) i += 1;
    if (i >= s.length) return null;
    if (s[i] === '>') return { end: i + 1, name, closing, href };
    const attr = /^[^\s/>][^\s/>=]*/.exec(s.slice(i))?.[0] ?? s.charAt(i);
    i += attr.length;
    let value = '';
    const eq = /^\s*=\s*/.exec(s.slice(i));
    if (eq !== null) {
      i += eq[0].length;
      const q = s.charAt(i);
      if (q === '"' || q === "'") {
        const close = s.indexOf(q, i + 1);
        if (close === -1) return null;
        value = s.slice(i + 1, close);
        i = close + 1;
      } else {
        value = /^[^\s>]*/.exec(s.slice(i))?.[0] ?? '';
        i += value.length;
      }
    }
    // The first `href` wins, as in a browser.
    if (attr.toLowerCase() === 'href' && href === undefined) href = value;
  }
};

/** Where markup that starts at `at` ends: a comment, a declaration or a processing instruction. */
const skipMarkup = (s: string, at: number): number => {
  const end = s.startsWith('<!--', at) ? s.indexOf('-->', at + 2) : s.indexOf('>', at);
  if (end === -1) return s.length;
  return end + (s.startsWith('<!--', at) ? 3 : 1);
};

export const cleanHtml = (input: string, keep: ReadonlySet<string>): string | null => {
  if (CONTROL.test(input)) return null;
  let out = '';
  let text = '';
  const open: string[] = [];
  const refused: string[] = [];
  const flush = () => {
    // A control or bidi character written as a numeric reference is refused like a raw one.
    if (CONTROL.test(decodeNumeric(text))) refused.push(text);
    out += escapeText(text);
    text = '';
  };
  for (let i = 0; i < input.length;) {
    const ch = input.charAt(i);
    const next = input.charAt(i + 1);
    if (ch !== '<' || !/[a-z/!?]/i.test(next)) {
      text += ch;
      i += 1;
      continue;
    }
    flush();
    if (next === '!' || next === '?' || (next === '/' && !/[a-z]/i.test(input.charAt(i + 2)))) {
      i = skipMarkup(input, i);
      continue;
    }
    const tag = readTag(input, i);
    if (tag === null) break; // A tag never closed: the rest is dropped, as a browser does.
    i = tag.end;
    if (!tag.closing && RAW.has(tag.name)) {
      // Searched in the original: `toLowerCase()` can change the length (İ), which would shift the index.
      const closer = new RegExp(`</${tag.name}`, 'gi');
      closer.lastIndex = i;
      const close = closer.exec(input)?.index ?? -1;
      if (close === -1 || tag.name === 'plaintext') break;
      i = close;
      continue;
    }
    if (!keep.has(tag.name)) continue;
    if (tag.closing) {
      const at = open.lastIndexOf(tag.name);
      if (at === -1) continue;
      while (open.length > at) out += `</${open.pop() ?? ''}>`;
      continue;
    }
    if (tag.name === 'br') {
      out += '<br>';
      continue;
    }
    if (tag.name === 'a') {
      if (tag.href === undefined || open.includes('a')) continue;
      const href = decodeReferences(tag.href);
      if (href === null || !isSafeHref(href)) return null;
      out += `<a href="${href.replace(/&/g, '&amp;')}">`;
    } else out += `<${tag.name}>`;
    open.push(tag.name);
  }
  flush();
  if (refused.length > 0) return null;
  while (open.length > 0) out += `</${open.pop() ?? ''}>`;
  return out;
};

/**
 * The note as it may be stored, or null when it must be refused: empty after cleaning, a control character, a
 * link that is not http, https or mailto, or longer than `NOTE_BODY_MAX` once cleaned. Text with no tag at all is
 * stored as one paragraph, so every stored note reads as HTML.
 */
export const cleanNoteHtml = (input: string): string | null => {
  if (input.length > NOTE_BODY_MAX) return null;
  const out = cleanHtml(input, NOTE_TAGS);
  if (out === null) return null;

  const words = out.replace(/<[^>]*>/g, '').replace(/&(nbsp|#160|#xa0);/gi, ' ');
  if (words.trim() === '') return null;
  const html = out.includes('<') ? out : `<p>${out}</p>`;
  return html.length > NOTE_BODY_MAX ? null : html;
};
