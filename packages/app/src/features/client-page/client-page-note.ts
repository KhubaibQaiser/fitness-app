import { ApiError } from '@gymos/contracts';
import { lostSaveCause } from '../../api/lost-save';

/**
 * A coach's note as stored (the owner's ruling, 2026-12-11): HTML written by the react-native-enriched-html
 * editor and cleaned by the API to bold, italic, both lists, line breaks and http, https or mailto links
 * (`cleanNoteHtml` in `packages/modules/src/shared/clean-html.ts`, the trust boundary). A note with none of those
 * tags is an older plain note and is shown as its text.
 */

/** The API's limit on a note's body as stored (`apps/api/src/schemas.ts`, `noteBody`). */
export const NOTE_MAX = 4000;

// The same rule as the API's `isSafeHref` (`packages/modules/src/shared/clean-html.ts`), which app can't import.
const CONTROL = /[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/;

/** A link address a reader may open: one token, parsed by `new URL()`, scheme http, https or mailto. */
export const isSafeLink = (href: string): boolean => {
  if (href === '' || /[\s\\<>"'`]/.test(href) || CONTROL.test(href)) return false;
  if (!/^(https?:\/\/|mailto:)/i.test(href)) return false;
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(href).protocol);
  } catch {
    // An address `new URL()` can't parse is never opened or saved, on purpose.
    return false;
  }
};

/** What a click on a note's link does: the first shows the address, the second opens it if still safe. */
export const linkClick = (revealed: boolean, href: string): 'reveal' | 'open' | 'block' =>
  !revealed ? 'reveal' : isSafeLink(href) ? 'open' : 'block';

/** A middle-click or "open in new tab" fires `auxclick`, which skips the press-twice rule: cancel it on links. */
export const blockLinkAuxClick = (e: { target: unknown; preventDefault: () => void }): void => {
  const t = e.target as { closest?: (selector: string) => unknown } | null;
  if (t?.closest?.('a')) e.preventDefault();
};

/** True for an older note stored as plain text: none of the tags the API keeps. */
export const isPlainNote = (body: string): boolean =>
  !/<(p|br|b|strong|i|em|ul|ol|li|a)[\s>/]/i.test(body);

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** A stored note as plain lines (a block's end is a line break), for where it is drawn as text. */
export const noteText = (body: string): string =>
  isPlainNote(body)
    ? body
    : body
        .replace(/<\/(p|li)>|<br>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
          const code =
            e.startsWith('#x') || e.startsWith('#X')
              ? parseInt(e.slice(2), 16)
              : e.startsWith('#')
                ? Number(e.slice(1))
                : NaN;
          if (code > 0 && code <= 0x10ffff) return String.fromCodePoint(code);
          return ENTITIES[e.toLowerCase()] ?? all;
        })
        .replace(/\n+$/, '');

/** The editor's HTML as it is sent: without the `<html>` wrapper the editor adds (the API drops it anyway). */
export const editorNoteHtml = (html: string): string =>
  html.replace(/^\s*<html>/i, '').replace(/<\/html>\s*$/i, '');

/** The link form's error for an address, or '' when it may be added. */
export const LINK_BAD = 'Use a full address that starts with https://, http:// or mailto:.';
export const linkProblem = (address: string): string => (isSafeLink(address) ? '' : LINK_BAD);

/** The API refused the note's text (an unsafe link, a control character, nothing left once cleaned). */
export const isRefusedNote = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 422 && error.code === 'NOTE_REFUSED';

const NOTE_FAILED = "Couldn't save the note. Check your connection, then save again.";
const NOTE_MAY_BE_SAVED = 'The note may be saved. Look at the notes before you save it again.';
const NOTE_REFUSED = 'Use only http, https or mailto links. Then save.';

export const saysMayBeSaved = (line: string): boolean => line.endsWith(NOTE_MAY_BE_SAVED);

export const noteFailureWords = (error: unknown, sent: boolean, shown = ''): string => {
  if (isRefusedNote(error)) return NOTE_REFUSED;
  const cause = sent ? lostSaveCause(error) : null;
  if (cause !== null) return `${cause} ${NOTE_MAY_BE_SAVED}`;
  return saysMayBeSaved(shown) ? shown : NOTE_FAILED;
};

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
