import { ApiError } from '@gymos/contracts';

export const INSTRUCTIONS_MAX = 2000;
const COUNT_FROM = 1800;

export const PLACEHOLDER =
  'e.g. Prefer high-protein breakfasts. Keep prep notes under 10 minutes. Use a warm, encouraging tone.';
export const HELPER =
  'How meals are named and described in your plans. It never changes calories, macros or which foods are picked.';
export const NOTHING_TO_SAVE = 'No changes to save';

const count = (n: number): string => n.toLocaleString('en-US');

export const wordCount = (words: string): number => words.trim().length;

export const counterWords = (n: number): string =>
  n < COUNT_FROM ? '' : `${count(n)} of ${count(INSTRUCTIONS_MAX)} characters`;

export const limitWords = (n: number): string =>
  n <= INSTRUCTIONS_MAX
    ? ''
    : `${count(INSTRUCTIONS_MAX)} characters at most. Remove ${count(n - INSTRUCTIONS_MAX)}.`;

export const versionWords = (version: number): string =>
  version === 0 ? 'Nothing saved yet' : `Version ${version}`;

export const savedWords = (changed: boolean): string =>
  changed
    ? 'Used from each client’s next generated plan. Plans already made keep their wording until you regenerate them, one client at a time.'
    : 'Nothing in the wording changed, so plans are named as before.';

export type SaveFailure = { title: string; sentence: string; refused: boolean; unsure: boolean };

const KEPT = 'Everything you wrote is still here.';
const NO_ANSWER = [502, 504];
const SAYS_NOTHING_ABOUT_AN_EARLIER_TRY = [401, 403, 408, 429];

const notSaved = (sentence: string, refused = false): SaveFailure => ({
  title: 'The instructions weren’t saved.',
  sentence,
  refused,
  unsure: false,
});
const maybeSaved = (sentence: string): SaveFailure => ({
  title: 'The instructions may not be saved.',
  sentence,
  refused: false,
  unsure: true,
});

export const saveFailure = (
  error: unknown,
  { sent, before }: { sent: boolean; before: SaveFailure | null },
): SaveFailure => {
  const lost = before?.unsure === true ? before : null;
  if (!sent) return lost ?? notSaved(`The connection dropped. ${KEPT}`);
  if (!(error instanceof ApiError) || NO_ANSWER.includes(error.status))
    return maybeSaved(`The server didn’t answer. ${KEPT}`);
  if (error.status >= 500) return maybeSaved(`Something went wrong on the server. ${KEPT}`);
  if (lost !== null && SAYS_NOTHING_ABOUT_AN_EARLIER_TRY.includes(error.status)) return lost;
  if (error.status === 422) return notSaved(error.title, true);
  return notSaved(`The server didn’t save them. ${KEPT}`);
};

export const saveFailureLog = (error: unknown) => {
  const api = error instanceof ApiError ? error : null;
  return {
    operation: 'save meal instructions',
    status: api?.status ?? null,
    code: api?.code ?? null,
    requestId: api?.requestId ?? null,
    cause: error,
  };
};

export const editorHtml = (html: string): string =>
  html.replace(/^\s*<html>/i, '').replace(/<\/html>\s*$/i, '');

export const hasWords = (html: string): boolean =>
  html
    .replace(/<[^>]*>/g, '')
    .replaceAll('&nbsp;', ' ')
    .trim() !== '';

export const isSameText = (a: string, b: string): boolean =>
  a === b || (!hasWords(a) && !hasWords(b));

type Keys = Pick<KeyboardEvent, 'code' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>;

const WITH_SHIFT = new Set(['KeyC', 'KeyX', 'Digit7', 'Digit8', 'Digit9']);

export const isOtherFormatKey = (e: Keys): boolean => {
  if (!e.metaKey && !e.ctrlKey) return false;
  if (e.altKey) return /^Digit[0-6]$/.test(e.code) || (e.shiftKey && e.code === 'KeyC');
  if (e.shiftKey) return WITH_SHIFT.has(e.code);
  return e.code === 'KeyU';
};
