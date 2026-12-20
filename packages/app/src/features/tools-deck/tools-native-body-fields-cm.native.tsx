import { View } from 'react-native';
import { ToolsNativeField } from './tools-native-field.native';
import type { ToolsModel } from './use-tools-screen';

/**
 * Native: the Body fields in centimetres (Tools 5.5, web `.fg>.f{flex:1 1 92px}`): weight, age (TDEE only) and
 * height share one wrapping row, each at least 92 wide. Its own layout for this unit set: a units change swaps
 * this component for the feet-and-inches one, so no field's basis changes after its first layout (React Native
 * 0.88 does not re-lay out a view whose `flexBasis` changes; lane 3 note of 2026-12-20).
 */
export const ToolsNativeBodyFieldsCm = ({
  m,
  withAge,
  lineId,
}: {
  m: ToolsModel;
  withAge: boolean;
  lineId: string;
}) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    <ToolsNativeField m={m} id="weight" label="Weight" unit={m.units.weight} lineId={lineId} />
    {withAge ? (
      <ToolsNativeField m={m} id="age" label="Age" unit="yr" numeric lineId={lineId} />
    ) : null}
    <ToolsNativeField m={m} id="heightCm" label="Height" unit="cm" lineId={lineId} />
  </View>
);
