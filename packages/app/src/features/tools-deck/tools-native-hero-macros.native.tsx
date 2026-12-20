import { Text, View } from 'react-native';
import { GdRoll } from '@gymos/ui';
import { GdLoadingBlock } from '../../glass-deck/gd-loading-block.native';
import { ToolsNativeMacroBar } from './tools-native-macro-bar.native';
import type { ToolsNativeLook } from './use-tools-native-look.native';
import type { ToolsModel } from './use-tools-screen';

const SWATCH = [1, 0.55, 0.28] as const;
/** Over 99,999 grams the three columns become rows, the share before the number (Tools 5.3). */
const LONG = 99_999;

/**
 * Native: the macro split hero (Tools 5.3, shared 9.39): three figures with their swatches and shares, then the
 * bar; over 99,999 g the figures become rows. Web: `tools-hero-macros.tsx`.
 */
export const ToolsNativeHeroMacros = ({ m, look }: { m: ToolsModel; look: ToolsNativeLook }) => {
  const parts = m.macros.parts;
  const long = parts.some((p) => Number(p.grams.replace(/,/g, '')) > LONG);
  return (
    <View style={{ flex: 1, minWidth: 0, rowGap: 4 }}>
      <View style={long ? { rowGap: 4 } : { flexDirection: 'row', columnGap: 8 }}>
        {parts.map((p, i) => (
          <View
            key={p.name}
            style={
              long
                ? { flexDirection: 'row', alignItems: 'baseline', columnGap: 8 }
                : { flex: 1, minWidth: 0 }
            }
          >
            <GdLoadingBlock
              loading={m.loading}
              contentStyle={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: look.c.lens,
                  opacity: SWATCH[i],
                }}
              />
              <Text style={look.label}>{p.name}</Text>
            </GdLoadingBlock>
            {long ? (
              <GdLoadingBlock loading={m.loading} style={{ flex: 1 }}>
                <Text style={look.line}>{p.share}%</Text>
              </GdLoadingBlock>
            ) : null}
            <GdLoadingBlock
              loading={m.loading}
              contentStyle={{ flexDirection: 'row', alignItems: 'baseline' }}
            >
              <GdRoll value={p.grams} style={look.figureSmall} lineHeight={28} ready={!m.loading} />
              {m.macros.empty ? null : <Text style={look.unit}> g</Text>}
            </GdLoadingBlock>
            {long ? null : (
              <GdLoadingBlock loading={m.loading}>
                <Text style={look.line}>{p.share}%</Text>
              </GdLoadingBlock>
            )}
          </View>
        ))}
      </View>
      <GdLoadingBlock loading={m.loading}>
        <ToolsNativeMacroBar look={look} shares={parts.map((p) => p.share)} reduced={m.reduced} />
      </GdLoadingBlock>
    </View>
  );
};
