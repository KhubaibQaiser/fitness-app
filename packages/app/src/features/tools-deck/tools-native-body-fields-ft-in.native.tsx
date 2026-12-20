import { View } from 'react-native';
import { ToolsNativeField } from './tools-native-field.native';
import type { ToolsModel } from './use-tools-screen';

/**
 * Native: the Body fields in feet and inches (Tools 5.5, web `.fg.n4>.f{flex-basis:40%}`): weight, age (TDEE
 * only), feet and inches at 40% each, so they sit two to a row. Its own layout for this unit set, so no field's
 * basis changes after its first layout (see `tools-native-body-fields-cm.native.tsx`).
 */
export const ToolsNativeBodyFieldsFtIn = ({
  m,
  withAge,
  lineId,
}: {
  m: ToolsModel;
  withAge: boolean;
  lineId: string;
}) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    <ToolsNativeField
      m={m}
      id="weight"
      label="Weight"
      unit={m.units.weight}
      lineId={lineId}
      quarter
    />
    {withAge ? (
      <ToolsNativeField m={m} id="age" label="Age" unit="yr" numeric lineId={lineId} quarter />
    ) : null}
    <ToolsNativeField
      m={m}
      id="heightFt"
      label="Height"
      unit="ft"
      numeric
      lineId={lineId}
      quarter
    />
    <ToolsNativeField m={m} id="heightIn" label="Height" unit="in" lineId={lineId} quarter />
  </View>
);
