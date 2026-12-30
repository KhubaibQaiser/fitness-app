'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdSegmented } from '../../../glass-deck/gd-segmented/gd-segmented';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import { MACRO_PRESETS } from '../../../lib/macro-split';
import type { ToolsModel } from '../use-tools-screen';
import { ToolsField } from './tools-field';
import { ToolsGroupLine } from './tools-group-line';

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
            onChange={(id) => {
              const preset = PRESETS.find((p) => p.id === id);
              if (preset !== undefined) m.setMacro(preset.id);
            }}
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
          {m.macros.perGramLine}
        </Text>
      </GdWellSection>
    </>
  );
};
