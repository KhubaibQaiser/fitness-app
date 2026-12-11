/**
 * A coach's note is stored as Markdown (the owner's ruling, 2026-12-11): only bold, italic, bulleted and
 * numbered lists, and links to http, https or mailto may be in it. This check runs on every save, because any
 * client can post any text. It refuses rather than strips, so a saved note is always the text the coach wrote.
 */

/** The API's limit on a note's body (`apps/api/src/schemas.ts`, `noteBody`). */
export const NOTE_BODY_MAX = 4000;

// C0 controls but tab, newline and carriage return; DEL and C1; bidi overrides and isolates (they can disguise text).
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f‪-‮⁦-⁩]/;
// The start of an HTML tag, closing tag, comment, declaration or autolink; `a < b` and `<3` are text.
const HTML = /<[A-Za-z/!?]/;
const IMAGE = /!\[[^\]]*\]\(/;
const REFERENCE = /^ {0,3}\[[^\]]*\]:/m;
// An entity, which Markdown decodes inside a link (`java&#x09;script:`).
const ENTITY = /&(#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/i;
const SCHEMES = new Set(['http:', 'https:', 'mailto:']);

/** A link address that a reader may open: one token, parsed by `new URL()`, with an allowed scheme. */
export const isSafeLink = (href: string): boolean => {
  if (href === '' || /[\s\\<>"']/.test(href) || ENTITY.test(href) || CONTROL.test(href))
    return false;
  if (!/^(https?:\/\/|mailto:)/i.test(href)) return false;
  try {
    return SCHEMES.has(new URL(href).protocol);
  } catch {
    // An address `new URL()` can't parse is refused on purpose: the caller answers 422.
    return false;
  }
};

/** Every inline link's address (`](address)`, parentheses balanced); null when one is never closed. */
const linkTargets = (body: string): string[] | null => {
  const out: string[] = [];
  for (let at = body.indexOf(']('); at !== -1; at = body.indexOf('](', at + 2)) {
    let depth = 1;
    let end = at + 2;
    for (; end < body.length && depth > 0; end += 1) {
      if (body[end] === '(') depth += 1;
      else if (body[end] === ')') depth -= 1;
    }
    if (depth > 0) return null;
    out.push(body.slice(at + 2, end - 1));
  }
  return out;
};

/** True when the note may be stored; any other text is refused with one fixed message. */
export const isSafeNoteBody = (body: string): boolean => {
  if (body.length === 0 || body.length > NOTE_BODY_MAX) return false;
  if (CONTROL.test(body) || HTML.test(body) || IMAGE.test(body) || REFERENCE.test(body))
    return false;
  const targets = linkTargets(body);
  return targets?.every(isSafeLink) === true;
};
