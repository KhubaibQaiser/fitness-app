'use client';

import { lazy, Suspense } from 'react';
import { Text, View } from 'tamagui';
import { GD_BUTTON, GdIcon } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdSheet } from '../../glass-deck/gd-sheet';
import { ClientPageNoteLinkForm } from './client-page-note-link-form';
import { NOTE_TOOLS, type NoteSheetModel } from './use-client-page-note-sheet';

// Tiptap and DOMPurify need a DOM: the editor loads in the browser when the sheet first opens.
const EnrichedTextInput = lazy(() =>
  import('react-native-enriched-html').then((m) => ({ default: m.EnrichedTextInput })),
);

const BOX = { height: GD_BUTTON.actHeight, radius: GD_BUTTON.actRadius };
// Links are added with the Link tool only: typed addresses are not turned into links.
const NO_AUTOLINK = null;

/**
 * The Add note sheet (design 5.12): the shared sheet as a form with one required rich text field (shared 9.26):
 * a toolbar of five tools that never take the caret, the link form when Link is pressed, the editor, the error
 * line; then Cancel and Save note.
 */
export const ClientPageNoteSheet = ({ s, name }: { s: NoteSheetModel; name: string }) => {
  const { id } = s;
  const bad = s.error !== '';
  return (
    <GdSheet
      open={s.open}
      dimmed={s.dimmed}
      onClose={s.close}
      title="Add note"
      hint={`For ${name}. It is saved with today's date.`}
      initialFocus={s.focusArea}
    >
      <View className="nf">
        <Text id={`${id}-l`} className="fl">
          Note
          <Text aria-hidden className="req">
            *
          </Text>
        </Text>
        <View className={bad ? 'rt bad' : 'rt'}>
          <View
            className="rtb"
            role="toolbar"
            aria-label="Formatting"
            aria-controls={`${id}-a`}
            // The tools never take the caret away (shared 9.26).
            onMouseDown={(e: { preventDefault: () => void }) => e.preventDefault()}
          >
            {NOTE_TOOLS.map((t) => (
              <button
                key={t.id}
                type="button"
                className="rtt"
                aria-label={t.name}
                aria-pressed={s.pressed[t.id]}
                aria-expanded={t.id === 'link' ? s.form !== null : undefined}
                onClick={() => s.onTool(t.id)}
              >
                {t.id === 'bold' ? (
                  <b>B</b>
                ) : t.id === 'italic' ? (
                  <em>I</em>
                ) : t.id === 'link' ? (
                  <u>Link</u>
                ) : (
                  <GdIcon name={t.id} color="currentColor" />
                )}
              </button>
            ))}
          </View>
          {s.form === null ? null : <ClientPageNoteLinkForm s={s} form={s.form} />}
          <View ref={s.area} id={`${id}-a`} className="ta">
            <Suspense fallback={null}>
              <EnrichedTextInput
                ref={s.editor}
                autoFocus
                defaultValue={s.first}
                scrollEnabled={false}
                linkRegex={NO_AUTOLINK}
                onChangeText={s.onChangeText}
                onChangeHtml={s.onChangeHtml}
                onChangeState={s.onChangeState}
                onChangeSelection={s.onChangeSelection}
                onLinkDetected={s.onLinkDetected}
              />
            </Suspense>
          </View>
        </View>
        <Text id={`${id}-e`} role="alert" className="fe">
          {s.error}
        </Text>
      </View>
      <View className="row2">
        <GdButton kind="cancel" box={BOX} label="Cancel" onPress={s.close} />
        <GdButton
          kind="primary"
          box={BOX}
          bare
          label={s.saving ? 'Saving…' : 'Save note'}
          onPress={s.save}
        />
      </View>
    </GdSheet>
  );
};
