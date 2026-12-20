import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GdRoll } from '@gymos/ui';
import { GdLoadingBlock } from '../../glass-deck/gd-goal/gd-loading-block.native';
import { ToolsNativeHeroLine } from './tools-native-hero-line.native';
import { TOOLS_DASH } from './tools-results';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import type { useToolsNativeResults } from './use-tools-native-results.native';
import type { ToolsModel } from './use-tools-screen';

/**
 * Native: the TDEE hero (Tools 5.3): "Target", the number with " kcal a day", the weekly change or warning, and
 * BMR and TDEE beside it, which fade out while the working is open (3.5). Web: `tools-hero-tdee.tsx`.
 */
export const ToolsNativeHeroTdee = ({
  m,
  look,
  sideStyle,
}: {
  m: ToolsModel;
  look: ToolsNativeLook;
  /** The side figures' fade while the working is open (the results pane's). */
  sideStyle: ReturnType<typeof useToolsNativeResults>['sideStyle'];
}) => {
  const t = m.tdee;
  const ready = !m.loading;
  return (
    <>
      <View style={{ flex: 1, minWidth: 0 }}>
        <GdLoadingBlock loading={m.loading}>
          <Text style={look.label}>Target</Text>
        </GdLoadingBlock>
        <GdLoadingBlock
          loading={m.loading}
          style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' }}
        >
          <GdRoll value={t.target} style={look.figure} lineHeight={32} ready={ready} />
          {t.target === TOOLS_DASH ? null : <Text style={look.unit}> kcal a day</Text>}
        </GdLoadingBlock>
        <GdLoadingBlock loading={m.loading}>
          <ToolsNativeHeroLine
            look={look}
            text={t.line.text}
            icon={t.line.tone === null ? null : 'alert'}
            tone={t.line.tone}
            reduced={m.reduced}
          />
        </GdLoadingBlock>
      </View>
      <Animated.View testID="tools-side" style={[{ flexShrink: 0, gap: 4 }, sideStyle]}>
        {t.side.map((s) => (
          <View
            key={s.label}
            style={{
              flexDirection: 'row',
              gap: 8,
              justifyContent: 'flex-end',
              alignItems: 'baseline',
            }}
          >
            <Text style={look.sideLabel}>{s.label}</Text>
            <GdLoadingBlock loading={m.loading}>
              <GdRoll value={s.value} style={look.sideValue} lineHeight={20} ready={ready} />
            </GdLoadingBlock>
          </View>
        ))}
      </Animated.View>
    </>
  );
};
