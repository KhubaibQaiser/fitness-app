'use client';

import type { RefObject } from 'react';
import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdEmptyNote } from '../../../glass-deck/gd-empty-note/gd-empty-note';
import { GdGoal } from '../../../glass-deck/gd-goal/gd-goal';
import type { ToolsModel } from '../use-tools-screen';
import { ToolsActivityWell } from './tools-activity-well';
import { ToolsBodyWell } from './tools-body-well';
import { ToolsMacroWells } from './tools-macro-wells';

/**
 * The inputs pane (Tools 5.4): mid glass holding the calculator's wells, or the in-flow note when the units or
 * the pace settings did not arrive (state 3), with no silent fall-back.
 */
export const ToolsInputsPane = ({
  m,
  paneRef,
}: {
  m: ToolsModel;
  paneRef: RefObject<HTMLElement | null>;
}) => (
  <View ref={paneRef as never} className="inp">
    <GlassDeckSurface depth="mid" radius={28} className="pane">
      {m.failed ? (
        <View className="note">
          <GdEmptyNote
            icon="alert"
            title="Can't load the calculators"
            line="Your units and pace settings didn't arrive. Check your connection, then try again."
            action={{ label: 'Try again', onPress: m.retry }}
          />
        </View>
      ) : null}
      {!m.failed && m.calc !== 'macros' ? (
        <ToolsBodyWell m={m} withAge={m.calc === 'tdee'} />
      ) : null}
      {!m.failed && m.calc === 'tdee' ? (
        <>
          <ToolsActivityWell m={m} />
          <GdGoal
            pace={m.tdee.pace}
            preset={m.preset}
            onPreset={m.setPreset}
            onRate={m.setRate}
            onTarget={m.setTarget}
            tdeeKcal={m.tdee.tdeeKcal}
            weightUnit={m.units.weight}
            emptyHint="Enter weight, height and age to set a calorie target."
            desktop={m.desktop}
          />
        </>
      ) : null}
      {!m.failed && m.calc === 'macros' ? <ToolsMacroWells m={m} /> : null}
    </GlassDeckSurface>
  </View>
);
