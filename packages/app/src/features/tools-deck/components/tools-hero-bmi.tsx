'use client';

import { Text, View } from 'tamagui';
import { GdIcon, GdRoll } from '@gymos/ui';
import type { ToolsModel } from '../use-tools-screen';
import { ToolsBmiScale } from './tools-bmi-scale';

/** The BMI hero (Tools 5.3): the number to one decimal, the category with its icon, then the band scale. */
export const ToolsHeroBmi = ({ m }: { m: ToolsModel }) => {
  const b = m.bmi;
  const tone = b.look?.tone ?? null;
  return (
    <View className="hm">
      <Text className="hl sk">BMI</Text>
      <Text className="hn sk">
        <GdRoll value={b.value} ready={!m.loading} />
      </Text>
      <Text
        render="div"
        className={tone === null || tone === 'ink2' ? 'hsb sk' : 'hsb c sk'}
        style={tone === null ? undefined : { color: `var(--gd-${tone})` }}
      >
        {b.look === null ? null : (
          <span key={b.look.icon + b.look.tone} className="ic pop">
            <GdIcon name={b.look.icon} use="kind" color="currentColor" />
          </span>
        )}
        <span>
          <GdRoll value={b.line} ready={!m.loading} />
        </span>
      </Text>
      <ToolsBmiScale marker={b.marker} />
    </View>
  );
};
