'use client';

import { Text, View } from 'tamagui';
import { GdIcon, GdRoll } from '@gymos/ui';
import { TOOLS_DASH } from '../tools-results';
import type { ToolsModel } from '../use-tools-screen';

/** The TDEE hero (Tools 5.3): "Target", the number with " kcal a day", the weekly change or warning; BMR and TDEE beside it. */
export const ToolsHeroTdee = ({ m }: { m: ToolsModel }) => {
  const t = m.tdee;
  const empty = t.target === TOOLS_DASH;
  return (
    <>
      <View className="hm">
        <Text className="hl sk">Target</Text>
        <Text className="hn sk">
          <GdRoll value={t.target} ready={!m.loading} />
          {empty ? null : <span className="u"> kcal a day</span>}
        </Text>
        <Text
          render="div"
          className={t.line.tone === null ? 'hsb sk' : 'hsb c sk'}
          style={t.line.tone === null ? undefined : { color: `var(--gd-${t.line.tone})` }}
        >
          {t.line.tone === null ? null : (
            <span key={t.line.tone} className="ic pop">
              <GdIcon name="alert" use="kind" color="currentColor" />
            </span>
          )}
          <span>{t.line.text}</span>
        </Text>
      </View>
      <View render="dl" className="side">
        {t.side.map((s) => (
          <View key={s.label}>
            <Text render="dt">{s.label}</Text>
            <Text render="dd" className="sk">
              <GdRoll value={s.value} ready={!m.loading} />
            </Text>
          </View>
        ))}
      </View>
    </>
  );
};
