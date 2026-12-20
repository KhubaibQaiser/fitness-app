import { GdField } from '../../glass-deck/gd-field';
import { GdLoadingBlock } from '../../glass-deck/gd-goal/gd-loading-block.native';
import type { ToolsFieldId } from './tools-fields';
import type { ToolsModel } from './use-tools-screen';

const SPOKEN: Record<string, string> = { yr: 'years', ft: 'feet', in: 'inches' };

/**
 * Native: one narrow field well in a group (Tools 5.5): at least 92 wide, sharing the row (40% each in the
 * four-field row); the unit in its label row; described by the group's line. Web: `tools-field.tsx`.
 */
export const ToolsNativeField = ({
  m,
  id,
  label,
  unit,
  numeric = false,
  lineId,
  quarter = false,
}: {
  m: ToolsModel;
  id: ToolsFieldId;
  label: string;
  unit: string;
  numeric?: boolean;
  lineId: string;
  /** In the four-field row (height in feet and inches): `flex-basis: 40%`. */
  quarter?: boolean;
}) => (
  <GdLoadingBlock
    loading={m.loading}
    radius={16}
    style={{ flexGrow: 1, flexShrink: 1, flexBasis: quarter ? '40%' : 92, minWidth: 0 }}
  >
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
  </GdLoadingBlock>
);
