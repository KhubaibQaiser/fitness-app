'use client';

import { View } from 'tamagui';
import { GdField } from '../../glass-deck/gd-field';
import type { ToolsFieldId } from './tools-fields';
import type { ToolsModel } from './use-tools-screen';

const SPOKEN: Record<string, string> = { yr: 'years', ft: 'feet', in: 'inches' };

/** One narrow field well in a group (Tools 5.5): the unit in its label row, described by the group's line. */
export const ToolsField = ({
  m,
  id,
  label,
  unit,
  numeric = false,
  lineId,
}: {
  m: ToolsModel;
  id: ToolsFieldId;
  label: string;
  unit: string;
  numeric?: boolean;
  lineId: string;
}) => (
  <View className="f sk">
    <GdField
      id={`tools-${id}`}
      label={label}
      value={m.values[id]}
      onChangeText={(next) => m.setValue(id, next)}
      onBlur={() => m.check(id)}
      unit={{ shown: unit, spoken: `, in ${SPOKEN[unit] ?? unit}` }}
      group={{ invalid: m.bad.includes(id), lineId }}
      input={{ inputMode: numeric ? 'numeric' : 'decimal', autoComplete: 'off' }}
    />
  </View>
);
