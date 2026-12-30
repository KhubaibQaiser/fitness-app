'use client';

import { Text, View } from 'tamagui';
import { GdRoll } from '@gymos/ui';
import type { ToolsModel } from '../use-tools-screen';

const SWATCH = ['sw', 'sw s2', 'sw s3'] as const;
/** Over 99,999 grams the three columns become rows, the share before the number (Tools 5.3). */
const LONG = 99_999;

/** The macro split hero (Tools 5.3, shared 9.39): three figures with their swatches and shares, then the bar. */
export const ToolsHeroMacros = ({ m }: { m: ToolsModel }) => {
  const parts = m.macros.parts;
  const long = parts.some((p) => Number(p.grams.replace(/,/g, '')) > LONG);
  return (
    <View className={long ? 'tri long' : 'tri'}>
      {parts.map((p, i) => (
        <View key={p.name} className="fig">
          <Text className="hl sk">
            <span className={SWATCH[i]} />
            {p.name}
          </Text>
          <Text className="hn sk">
            <GdRoll value={p.grams} ready={!m.loading} />
            {m.macros.empty ? null : <span className="u"> g</span>}
          </Text>
          <Text render="p" className="hsb sk">
            {p.share}%
          </Text>
        </View>
      ))}
      <View className="mbar sk" aria-hidden>
        {parts.map((p, i) => (
          <View
            key={p.name}
            style={{ flexGrow: p.share, flexShrink: 1, flexBasis: 0, opacity: [1, 0.55, 0.28][i] }}
          />
        ))}
      </View>
    </View>
  );
};
