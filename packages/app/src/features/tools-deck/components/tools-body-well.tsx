'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdHeightField } from '../../../glass-deck/gd-height-field/gd-height-field';
import { GdSegmented } from '../../../glass-deck/gd-segmented/gd-segmented';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import type { ToolsModel } from '../use-tools-screen';
import { ToolsField } from './tools-field';
import { ToolsGroupLine } from './tools-group-line';
import { ToolsUnitsLine } from './tools-units-line';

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
          <View className="f ht sk">
            <GdHeightField
              id="tools-height"
              feet={m.values.heightFt}
              inches={m.values.heightIn}
              onFeet={(next) => m.setValue('heightFt', next)}
              onInches={(next) => m.setValue('heightIn', next)}
              onBlurFeet={() => m.check('heightFt')}
              onBlurInches={() => m.check('heightIn')}
              group={{
                invalid: m.bad.includes('heightFt') || m.bad.includes('heightIn'),
                lineId,
              }}
            />
          </View>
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
              onChange={(id) => {
                if (id === 'M' || id === 'F') m.setSex(id);
              }}
            />
          </View>
        </View>
      ) : null}
      <ToolsUnitsLine units={m.units} />
    </GdWellSection>
  );
};
