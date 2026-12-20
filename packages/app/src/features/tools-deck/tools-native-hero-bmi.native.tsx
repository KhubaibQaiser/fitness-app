import { Text, View } from 'react-native';
import { GdRoll } from '@gymos/ui';
import { ToolsNativeBmiScale } from './tools-native-bmi-scale.native';
import { ToolsNativeHeroLine } from './tools-native-hero-line.native';
import { ToolsNativeSk } from './tools-native-sk.native';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import type { ToolsModel } from './use-tools-screen';

/** Native: the BMI hero (Tools 5.3): the number to one decimal, the category with its icon, the band scale. Web: `tools-hero-bmi.tsx`. */
export const ToolsNativeHeroBmi = ({ m, look }: { m: ToolsModel; look: ToolsNativeLook }) => {
  const b = m.bmi;
  const ready = !m.loading;
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <ToolsNativeSk loading={m.loading}>
        <Text style={look.label}>BMI</Text>
      </ToolsNativeSk>
      <ToolsNativeSk loading={m.loading} style={{ alignSelf: 'flex-start' }}>
        <GdRoll value={b.value} style={look.figure} lineHeight={32} ready={ready} />
      </ToolsNativeSk>
      <ToolsNativeSk loading={m.loading}>
        <ToolsNativeHeroLine
          look={look}
          icon={b.look?.icon ?? null}
          tone={b.look?.tone ?? null}
          reduced={m.reduced}
        >
          <GdRoll
            value={b.line}
            style={
              b.look === null || b.look.tone === 'ink2'
                ? look.line
                : { ...look.line, ...look.lineTone, color: look.c[b.look.tone] }
            }
            lineHeight={20}
            ready={ready}
          />
        </ToolsNativeHeroLine>
      </ToolsNativeSk>
      <ToolsNativeSk loading={m.loading}>
        <ToolsNativeBmiScale look={look} marker={b.marker} reduced={m.reduced} />
      </ToolsNativeSk>
    </View>
  );
};
