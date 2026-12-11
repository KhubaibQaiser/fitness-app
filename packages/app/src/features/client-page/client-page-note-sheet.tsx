'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GD_BUTTON, GdIcon } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdSheet } from '../../glass-deck/gd-sheet';
import { NOTE_TOOLS, type NoteSheetModel } from './use-client-page-note-sheet';

const BOX = { height: GD_BUTTON.actHeight, radius: GD_BUTTON.actRadius };

/**
 * The Add note sheet (design 5.12): the shared sheet as a form with one required rich text field (shared 9.26):
 * a toolbar of four tools that never take the caret, the text area, the error line; then Cancel and Save note.
 */
export const ClientPageNoteSheet = ({ s, name }: { s: NoteSheetModel; name: string }) => {
  const id = useId();
  const bad = s.error !== '';
  return (
    <GdSheet
      open={s.open}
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
                onClick={() => s.onTool(t.id)}
              >
                {t.id === 'bold' ? (
                  <b>B</b>
                ) : t.id === 'italic' ? (
                  <em>I</em>
                ) : (
                  <GdIcon name={t.id} color="currentColor" />
                )}
              </button>
            ))}
          </View>
          <section
            ref={s.bindArea}
            id={`${id}-a`}
            className="ta"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline
            aria-required
            aria-labelledby={`${id}-l`}
            aria-describedby={`${id}-e`}
            aria-invalid={bad || undefined}
            onInput={s.onInput}
            onPaste={s.onPaste}
            onDrop={s.onDrop}
            onDragOver={(e) => e.preventDefault()}
            onKeyDown={s.onKeyDown}
          />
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
