'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import type { CheckInModel } from '../use-check-in-screen';

/**
 * The action bar (design 5.10, shared 9.44): the dock's material where the dock sits on the phone, at the foot
 * of the form column on desktop, holding Cancel and the screen's one primary. It is sticky inside the deck, never
 * a grid row of its own (4.2).
 */
export const CheckInBar = ({ m, leaving }: { m: CheckInModel; leaving: boolean }) => {
  const edit = m.mode === 'edit';
  const height = m.desktop ? 56 : 48;
  return (
    <View className={leaving ? 'bar leave' : 'bar'}>
      <GlassDeckSurface depth="mid" tint="g1" radius={26} className="bar-in">
        <View className="a-qb sk">
          <GdButton
            kind="cancel"
            todayRow
            label="Cancel"
            disabled={m.saving}
            box={{ height, radius: 18, padX: m.desktop ? 28 : 20, type: { size: 15, line: 24 } }}
            onPress={edit ? m.endEdit : m.leaveDone}
          />
        </View>
        <View className="a-go sk" ref={m.primaryBox as never}>
          <GdButton
            kind="primary"
            label={m.form.failure !== null ? 'Try again' : edit ? 'Save and re-run' : 'Get verdict'}
            box={{ height, radius: 18 }}
            form={{ phase: m.form.phase, waitingLabel: edit ? 'Re-running…' : 'Analyzing…' }}
            onPress={m.save}
          />
        </View>
      </GlassDeckSurface>
    </View>
  );
};
