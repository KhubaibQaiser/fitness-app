'use client';

import { Text, View } from 'tamagui';
import { GdRoll } from '@gymos/ui';
import { BMI_BANDS, type ToolsRow } from '../tools-results';
import type { ToolsModel } from '../use-tools-screen';

/** The working (Tools 5.3, shared 9.34's fold): the key-value rows behind the hero. */
export const ToolsWorking = ({ m }: { m: ToolsModel }) => {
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
  return (
    <>
      <View render="ul" className="kv">
        {rows.map((r) => (
          <View key={r.name} render="li" className={r.current === true ? 'cur' : ''}>
            <Text className="k">
              {r.name}
              {r.small === undefined ? null : <small>{r.small}</small>}
            </Text>
            <Text className="v">
              <GdRoll value={r.value} ready={!m.loading} />
            </Text>
          </View>
        ))}
      </View>
      {m.calc === 'bmi' ? (
        <Text render="p" className="hlp">
          WHO adult categories.
        </Text>
      ) : null}
    </>
  );
};
