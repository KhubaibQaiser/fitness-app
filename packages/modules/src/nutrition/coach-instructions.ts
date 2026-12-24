import { and, eq } from 'drizzle-orm';
import { hasContactDetails, NUMERIC_CLAIM_PATTERN } from '@gymos/ai';
import { err, ok, type Result } from '@gymos/core';
import { schema as s, type Db, type DbOrTx } from '@gymos/db';
import { writeAudit } from '../shared/audit';
import { cleanHtml, decodeReferences } from '../shared/clean-html';

const MAX_INSTRUCTIONS_LENGTH = 2000;

/**
 * Server-side sanitizer for coach-authored narration instructions
 * (ADR-0015 D2). Not optional, not the client's responsibility — this is
 * the only path anything is persisted through, and the derived value is
 * concatenated directly into an LLM system-prompt string, not merely
 * displayed back. Runs once, at the single write path (`saveInstructions`);
 * `getActiveInstructions` and `narrate.ts` read already-clean data.
 */
export const sanitizeInstructionsText = (raw: string): string => {
  let text = raw;
  // 1. Strip HTML tags and event-handler-style attributes. Defense in depth:
  // no renderer here uses dangerouslySetInnerHTML/innerHTML today, but a
  // value concatenated into an LLM prompt should not carry markup either way.
  text = text.replace(/<[^>]*>/g, ' ');
  text = text.replace(/[<>]/g, '');
  text = text.replace(/\bon\w+\s*=\s*(?:"[^"]*"|'[^']*'|\S+)/gi, '');
  // 2. Strip non-printable and zero-width/control Unicode used to hide or
  // obfuscate injected text from a casual read of what was saved.
  text = text.replace(/[\u0000-\u0008\u000B-\u001F]/g, ''); // control chars except \t (09) and \n (0A)
  text = text.replace(/[\u200B-\u200F\uFEFF]/g, ''); // zero-width chars + BOM
  // 3. Collapse runs of blank lines / excess whitespace.
  text = text.replace(/[ \t]+/g, ' ');
  text = text.replace(/\n{3,}/g, '\n\n');
  text = text.trim();
  // 4. Hard-cap length — bounds prompt-token cost and the blast radius of
  // any single bad input, on top of the form's own maxLength validation.
  return text.slice(0, MAX_INSTRUCTIONS_LENGTH);
};

const stripMarkdownLine = (line: string): string =>
  line
    .replace(/^#{1,6}\s*/, '') // heading marker
    .replace(/^[-*]\s+/, '') // bullet marker
    .replace(/\*\*(.+?)\*\*/g, '$1') // bold
    .replace(/\*(.+?)\*/g, '$1') // italic (asterisk form)
    .replace(/_(.+?)_/g, '$1') // italic (underscore form)
    .trim();

/**
 * Derives the plain, agent-readable string actually threaded into
 * `narrate.ts` — runs on already-sanitized input, strips the markdown-subset
 * syntax coaches type in the editor (bold/italic/heading/bullet), never a
 * general markdown parser.
 */
export const deriveInstructionsPlainText = (sanitizedRichText: string): string =>
  sanitizedRichText
    .split('\n')
    .map(stripMarkdownLine)
    .filter((line) => line.length > 0)
    .join('\n');

const INSTRUCTION_TAGS = new Set('p br b strong i em ul ol li h1 h2 h3 h4 h5 h6'.split(' '));
const FORMATTED = /<(p|br|h[1-6]|ul|ol)[\s>/]/i;
const HIDDEN = /[^\P{Cc}\t\n]|\p{Default_Ignorable_Code_Point}/gu;

const BLOCK_AFTER_TEXT = /(?<!^|<br>|<\/?(?:p|ul|ol|li|h[1-6])>)(?=<(?:p|ul|ol|li|h[1-6])>)/g;

const wordsOf = (html: string): string | null =>
  decodeReferences(
    html
      .replace(BLOCK_AFTER_TEXT, '\n')
      .replace(/<\/(?:p|li|h[1-6])>|<br>/g, '\n')
      .replace(/<[^>]*>/g, '')
      .replaceAll('&nbsp;', ' '),
  );

const SIGN = /(?:(?<![<>=])<=?|(?<![-<>=])>=?|(?<![<>=])=<)(?=[\t\p{Zs}]*[.,]?\p{N})/gu;

const wordOf = (sign: string): string => {
  if (sign.includes('=')) return sign.includes('<') ? 'at most' : 'at least';
  return sign === '<' ? 'under' : 'over';
};

const signsAsWords = (words: string): string => words.replace(SIGN, (sign) => ` ${wordOf(sign)} `);

const withoutSigns = (words: string): string =>
  words.replace(/=<|[<>]=?/g, ' ').replace(/[ \t]+/g, ' ');

const paragraphs = (plainText: string): string =>
  plainText
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => `<p>${line.replaceAll('&', '&amp;')}</p>`)
    .join('');

export const formattedInstructions = (row: { richText: string; plainText: string }): string =>
  FORMATTED.test(row.richText) ? row.richText : paragraphs(row.plainText);

export type InstructionsError = {
  code: 'INSTRUCTIONS_REFUSED' | 'INSTRUCTIONS_TOO_LONG' | 'INSTRUCTIONS_CONTACT_DETAILS';
};

export const readInstructions = (
  raw: string,
): Result<{ richText: string; plainText: string }, InstructionsError> => {
  const input = raw.replace(HIDDEN, '');
  const html = FORMATTED.test(input) ? cleanHtml(input, INSTRUCTION_TAGS) : undefined;
  if (html === null) return err({ code: 'INSTRUCTIONS_REFUSED' });
  const words = html === undefined ? input.replace(/<[^>]*>/g, ' ') : wordsOf(html);
  if (words === null) return err({ code: 'INSTRUCTIONS_REFUSED' });
  if (words.replace(HIDDEN, '') !== words) return err({ code: 'INSTRUCTIONS_REFUSED' });
  if (words.trim().length > MAX_INSTRUCTIONS_LENGTH) return err({ code: 'INSTRUCTIONS_TOO_LONG' });
  const checked = html === undefined ? sanitizeInstructionsText(words) : withoutSigns(words);
  if (hasContactDetails(deriveInstructionsPlainText(checked)))
    return err({ code: 'INSTRUCTIONS_CONTACT_DETAILS' });
  const plainText = deriveInstructionsPlainText(
    html === undefined ? checked : withoutSigns(signsAsWords(words)),
  );
  if (plainText.length > MAX_INSTRUCTIONS_LENGTH) return err({ code: 'INSTRUCTIONS_TOO_LONG' });
  if (words.trim() === '') return ok({ richText: '', plainText: '' });
  return ok({ richText: html ?? paragraphs(plainText), plainText });
};

export type CoachInstructions = {
  id: string;
  version: number;
  richText: string;
  plainText: string;
};

export const getActiveInstructions = async (
  db: DbOrTx,
  coachId: string,
): Promise<CoachInstructions | null> => {
  const [row] = await db
    .select()
    .from(s.coachMealInstructions)
    .where(
      and(eq(s.coachMealInstructions.coachId, coachId), eq(s.coachMealInstructions.isActive, true)),
    )
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    version: row.version,
    richText: formattedInstructions(row),
    plainText: row.plainText,
  };
};

export type SaveInstructionsResult = CoachInstructions & {
  /** The previously active plain_text, if any — lets the client show the
   * regenerate-confirm dialog only when the saved text actually changed,
   * without a second round-trip. */
  previousPlainText: string | null;
  changed: boolean;
  /** Non-blocking — see sanitizeInstructionsText's doc comment. Never blocks the save. */
  numericClaimWarning: boolean;
};

/**
 * Sanitizes both the stored markdown-subset string and the derived
 * `plain_text` before anything is persisted, writes a new version, flips
 * `is_active`, and audit-logs the change — same pattern
 * `writeDietaryProfileTx` (dietary.ts) already uses for versioned profiles.
 */
export const saveInstructions = async (
  db: Db,
  principal: { userId: string; coachId: string },
  rawText: string,
): Promise<Result<SaveInstructionsResult, InstructionsError>> => {
  const read = readInstructions(rawText);
  if (!read.ok) return read;
  const { richText, plainText } = read.value;
  const numericClaimWarning = NUMERIC_CLAIM_PATTERN.test(plainText);

  return db.transaction(async (tx) => {
    await tx
      .select({ id: s.coaches.id })
      .from(s.coaches)
      .where(eq(s.coaches.id, principal.coachId))
      .for('no key update');
    const previous = await getActiveInstructions(tx, principal.coachId);
    if (previous?.richText === richText)
      return ok({
        ...previous,
        previousPlainText: previous.plainText,
        changed: false,
        numericClaimWarning,
      });
    if (previous) {
      await tx
        .update(s.coachMealInstructions)
        .set({ isActive: false })
        .where(eq(s.coachMealInstructions.id, previous.id));
    }
    const [row] = await tx
      .insert(s.coachMealInstructions)
      .values({
        coachId: principal.coachId,
        version: (previous?.version ?? 0) + 1,
        isActive: true,
        richText,
        plainText,
        createdBy: principal.userId,
      })
      .returning();
    if (!row) throw new Error('coach meal instructions insert failed');
    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: 'coach_meal_instructions.update',
      resourceType: 'coach_meal_instructions',
      resourceId: row.id,
      before: { plainText: previous?.plainText ?? null },
      after: { plainText: row.plainText },
    });
    return ok({
      id: row.id,
      version: row.version,
      richText: row.richText,
      plainText: row.plainText,
      previousPlainText: previous?.plainText ?? null,
      changed: (previous?.plainText ?? '') !== plainText,
      numericClaimWarning,
    });
  });
};
