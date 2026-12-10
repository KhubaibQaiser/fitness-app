'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { MACRO_PRESETS, type MacroPresetId } from '../../lib/macro-split';
import { ToolsField } from './tools-field';
import { ToolsGroupLine } from './tools-group-line';
import type { ToolsModel } from './use-tools-screen';

const PRESETS = MACRO_PRESETS.map((p) => ({ id: p.id, label: p.label }));

/** The macro split's wells (Tools 5.8): Split (the presets and their shares) and Calories (one field). */
export const ToolsMacroWells = ({ m }: { m: ToolsModel }) => {
  const lineId = useId();
  return (
    <>
      <GdWellSection icon="food" title="Split">
        <View className="ch sk">
          <GdSegmented
            variant="section"
            label="Macro split"
            equal
            buttonPadX={6}
            labelSize={m.desktop ? 14 : 13}
            items={PRESETS}
            value={m.macro}
            onChange={(id) => m.setMacro(id as MacroPresetId)}
          />
        </View>
        <Text render="p" className="vl sk">
          {m.macros.label} <span className="sec">· {m.macros.detail}</span>
        </Text>
      </GdWellSection>
      <GdWellSection icon="bolt" title="Calories">
        <View className="fg">
          <ToolsField m={m} id="kcal" label="Daily calories" unit="kcal" numeric lineId={lineId} />
        </View>
        <ToolsGroupLine id={lineId} text={m.groupError} />
        <Text render="p" className="hlp">
          Grams use 4, 9 and 4 kcal per gram for protein, fat and carbs.
        </Text>
      </GdWellSection>
    </>
  );
};
