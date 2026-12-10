'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { ToolsField } from './tools-field';
import { ToolsGroupLine } from './tools-group-line';
import { ToolsUnitsLine } from './tools-units-line';
import type { ToolsModel } from './use-tools-screen';

const SEXES = [
  { id: 'M', label: 'Male' },
  { id: 'F', label: 'Female' },
] as const;

/** The Body well (Tools 5.5): the fields, their one error line, Sex (TDEE only) and the units line. */
export const ToolsBodyWell = ({ m, withAge }: { m: ToolsModel; withAge: boolean }) => {
  const lineId = useId();
  const ft = m.units.height === 'ft_in';
  return (
    <GdWellSection icon="user" title="Body">
      <View className={ft ? 'fg n4' : 'fg'}>
        <ToolsField m={m} id="weight" label="Weight" unit={m.units.weight} lineId={lineId} />
        {withAge ? (
          <ToolsField m={m} id="age" label="Age" unit="yr" numeric lineId={lineId} />
        ) : null}
        {ft ? (
          <>
            <ToolsField m={m} id="heightFt" label="Height" unit="ft" numeric lineId={lineId} />
            <ToolsField m={m} id="heightIn" label="Height" unit="in" lineId={lineId} />
          </>
        ) : (
          <ToolsField m={m} id="heightCm" label="Height" unit="cm" lineId={lineId} />
        )}
      </View>
      <ToolsGroupLine id={lineId} text={m.groupError} />
      {withAge ? (
        <View className="pr">
          <Text className="nm">Sex</Text>
          <View className="ch sk">
            <GdSegmented
              variant="section"
              label="Sex"
              equal={m.narrow}
              buttonPadX={m.narrow ? 6 : m.desktop ? 16 : 12}
              labelSize={m.desktop ? 14 : 13}
              items={SEXES}
              value={m.sex}
              onChange={(id) => m.setSex(id as 'M' | 'F')}
            />
          </View>
        </View>
      ) : null}
      <ToolsUnitsLine units={m.units} />
    </GdWellSection>
  );
};
