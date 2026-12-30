'use client';

import { View } from 'tamagui';
import { GD_BUTTON } from '@gymos/ui';
import { GdButton } from '../../../../../glass-deck/gd-button/gd-button';
import { GdField } from '../../../../../glass-deck/gd-field/gd-field';
import type { NoteSheetModel } from '../../../use-client-page-note-sheet';

const BOX = { height: GD_BUTTON.actHeight, radius: GD_BUTTON.actRadius };

/**
 * The Link tool's form (the owner's ruling, 2026-12-11): the full address in a field (shared 9.11), then Add link
 * or Save link, Remove link when the caret is in a link, and Cancel. The address is checked before it goes in.
 */
export const ClientPageNoteLinkForm = ({
  s,
  form,
}: {
  s: NoteSheetModel;
  form: NonNullable<NoteSheetModel['form']>;
}) => (
  <View className="rl">
    <GdField
      id="note-link"
      label="Link address"
      value={form.address}
      onChangeText={s.onAddress}
      required
      placeholder="https://"
      error={form.problem === '' ? undefined : form.problem}
      input={{
        inputMode: 'url',
        autoCapitalize: 'none',
        autoCorrect: false,
        autoComplete: 'off',
        onSubmitEditing: s.saveLink,
      }}
    />
    <View className="rla">
      <GdButton kind="cancel" box={BOX} label="Cancel" onPress={s.cancelLink} />
      {form.editing ? (
        <GdButton kind="cancel" box={BOX} label="Remove" onPress={s.removeLink} />
      ) : null}
      {/* Quiet, so Save note stays the sheet's one solid primary (O292). */}
      <GdButton
        kind="cancel"
        box={BOX}
        label={form.editing ? 'Save link' : 'Add link'}
        onPress={s.saveLink}
      />
    </View>
  </View>
);
