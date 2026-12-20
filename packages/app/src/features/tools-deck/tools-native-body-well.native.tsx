import { useId } from 'react';
import { Text, View } from 'react-native';
import { GdLoadingBlock } from '../../glass-deck/gd-loading-block.native';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { ToolsNativeBodyFieldsCm } from './tools-native-body-fields-cm.native';
import { ToolsNativeBodyFieldsFtIn } from './tools-native-body-fields-ft-in.native';
import { ToolsNativeGroupLine } from './tools-native-group-line.native';
import { ToolsNativeUnitsLine } from './tools-native-units-line.native';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import type { ToolsModel } from './use-tools-screen';

const SEXES = [
  { id: 'M', label: 'Male' },
  { id: 'F', label: 'Female' },
] as const;
const isSex = (id: string): id is 'M' | 'F' => id === 'M' || id === 'F';

/**
 * Native: the Body well (Tools 5.5): the fields in a wrapping row (gap 8), their one error line, Sex (TDEE only:
 * a 56 tall row, 8 above; stacked under 375 wide) and the units line. Web: `tools-body-well.tsx`.
 */
export const ToolsNativeBodyWell = ({
  m,
  look,
  withAge,
}: {
  m: ToolsModel;
  look: ToolsNativeLook;
  withAge: boolean;
}) => {
  const lineId = useId();
  const ft = m.units.height === 'ft_in';
  return (
    <GdWellSection icon="user" title="Body">
      {/* One layout per unit set (5.5). A units change swaps the component, so React mounts new views
          (https://react.dev/learn/preserving-and-resetting-state) and no field's basis changes once laid out. */}
      {ft ? (
        <ToolsNativeBodyFieldsFtIn m={m} withAge={withAge} lineId={lineId} />
      ) : (
        <ToolsNativeBodyFieldsCm m={m} withAge={withAge} lineId={lineId} />
      )}
      <ToolsNativeGroupLine look={look} id={lineId} text={m.groupError} reduced={m.reduced} />
      {withAge ? (
        <View
          style={
            m.narrow
              ? { gap: 8, paddingTop: 10, paddingBottom: 12, marginTop: 8 }
              : {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  minHeight: 56,
                  paddingVertical: 8,
                  marginTop: 8,
                }
          }
        >
          <Text style={look.rowLabel}>Sex</Text>
          <GdLoadingBlock loading={m.loading} radius={17}>
            <GdSegmented
              variant="section"
              label="Sex"
              equal={m.narrow}
              buttonPadX={m.narrow ? 6 : 12}
              labelSize={13}
              items={SEXES}
              value={m.sex}
              onChange={(id) => {
                if (isSex(id)) m.setSex(id);
              }}
            />
          </GdLoadingBlock>
        </View>
      ) : null}
      <ToolsNativeUnitsLine look={look} units={m.units} />
    </GdWellSection>
  );
};
