import { Text, View } from 'react-native';
import { GdRoll } from '@gymos/ui';
import { BMI_BANDS, type ToolsRow } from './tools-results';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import type { ToolsModel } from './use-tools-screen';

/**
 * Native: the working (Tools 5.3, shared 9.34's fold): key-value rows, 36 tall at least, a rule between them and
 * over the first; the current BMI band in 650 `ink`; under BMI, "WHO adult categories.". Web: `tools-working.tsx`.
 */
export const ToolsNativeWorking = ({ m, look }: { m: ToolsModel; look: ToolsNativeLook }) => {
  const rows: ToolsRow[] =
    m.calc === 'tdee'
      ? m.tdee.rows
      : m.calc === 'bmi'
        ? BMI_BANDS.map((b) => ({
            name: b.name,
            value: b.range,
            current: b.name === m.bmi.category,
          }))
        : m.macros.parts.map((p) => ({ name: p.name, small: p.kcalLine, value: p.kcal }));
  const rule = { borderTopWidth: 1, borderTopColor: look.c.rule };
  return (
    <View style={{ paddingBottom: 2 }}>
      <View style={[{ marginTop: 8 }, rule]}>
        {rows.map((r, i) => {
          const cur = r.current === true;
          return (
            <View
              key={r.name}
              testID="tools-working-row"
              style={[
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  minHeight: 36,
                  paddingVertical: 8,
                },
                i === 0 ? null : rule,
              ]}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={cur ? look.rowCurrent : look.rowName}>{r.name}</Text>
                {r.small === undefined ? null : <Text style={look.rowSmall}>{r.small}</Text>}
              </View>
              <GdRoll
                value={r.value}
                style={cur ? look.rowCurrent : look.rowValue}
                lineHeight={20}
                ready={!m.loading}
              />
            </View>
          );
        })}
      </View>
      {m.calc === 'bmi' ? <Text style={look.helper}>WHO adult categories.</Text> : null}
    </View>
  );
};
