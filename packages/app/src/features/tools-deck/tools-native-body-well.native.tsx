import { useId } from 'react';
import { Text, View } from 'react-native';
import { GdLoadingBlock } from '../../glass-deck/gd-loading-block.native';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { ToolsNativeField } from './tools-native-field.native';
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
      {/* One row per height unit: kg and cm is three fields at 92 basis, ft and in four at 40% (5.5). The row is
          drawn again when the units arrive, so no field keeps the other row's basis (seen on the simulator). */}
      <View key={ft ? 'ft' : 'cm'} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <ToolsNativeField
          m={m}
          id="weight"
          label="Weight"
          unit={m.units.weight}
          lineId={lineId}
          quarter={ft}
        />
        {withAge ? (
          <ToolsNativeField
            m={m}
            id="age"
            label="Age"
            unit="yr"
            numeric
            lineId={lineId}
            quarter={ft}
          />
        ) : null}
        {ft ? (
          <>
            <ToolsNativeField
              m={m}
              id="heightFt"
              label="Height"
              unit="ft"
              numeric
              lineId={lineId}
              quarter
            />
            <ToolsNativeField
              m={m}
              id="heightIn"
              label="Height"
              unit="in"
              lineId={lineId}
              quarter
            />
          </>
        ) : (
          <ToolsNativeField m={m} id="heightCm" label="Height" unit="cm" lineId={lineId} />
        )}
      </View>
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
