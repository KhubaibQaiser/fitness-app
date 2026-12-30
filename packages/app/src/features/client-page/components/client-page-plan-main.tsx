'use client';

import type { CSSProperties } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import { GdEmptyNote } from '../../../glass-deck/gd-empty-note/gd-empty-note';
import type { PlanBlock } from '../client-page-plan';

type MacroStyle = CSSProperties & { '--a': string };

/** The macro bar's and its key's shades: `ink` at 85, 45 and 20% (shared 9.27). */
const SHADE = { protein: '85%', carbs: '45%', fat: '20%' } as const;
const WORD = { protein: 'protein', carbs: 'carbs', fat: 'fat' } as const;

/**
 * Plan's main block (design 5.9): the version head with its chip, the kcal, the macro bar and its key, the draft or
 * review line and one action; or the in-flow empty note. Every figure is the plan's targets as the API returned them.
 */
export const ClientPagePlanMain = ({
  block: b,
  desktop,
  onGo,
}: {
  block: PlanBlock;
  desktop: boolean;
  onGo: (href: string) => void;
}) =>
  b.kind === 'empty' ? (
    <GdEmptyNote
      inFlow
      icon={b.icon}
      title={b.title}
      line={b.line}
      action={{ label: b.action, onPress: () => onGo(b.href) }}
    />
  ) : (
    <>
      <View className="in pl-h">
        <b>Version {b.version}</b>
        <i className={b.chip.dot === 'filled' ? 'chip' : 'chip off'}>
          <i />
          {b.chip.label}
        </i>
        {b.since === null ? null : <Text className="cap">{b.since}</Text>}
      </View>
      <View className="in metric pl-k">
        <span className="num">{b.kcal}</span>
        <span className="unit">kcal</span>
        <Text className="cap">a day</Text>
      </View>
      <View className="in mbar" role="img" aria-label={b.barName}>
        {b.macros.map((m) => {
          const style: MacroStyle = { flexGrow: m.kcal, '--a': SHADE[m.id] };
          return <i key={m.id} style={style} />;
        })}
      </View>
      <Text render="p" className="in mac">
        {b.macros.map((m) => {
          const style: MacroStyle = { '--a': SHADE[m.id] };
          return (
            <span key={m.id}>
              <i style={style} />
              <b>{m.grams} g</b> {WORD[m.id]}
            </span>
          );
        })}
        <span>
          <b>{b.fibreG} g</b> fibre
        </span>
      </Text>
      {b.line === null ? null : b.line.warn ? (
        <View className="in pl-w al">
          <GdIcon name="alert" use="kind" color="currentColor" />
          <Text>{b.line.text}</Text>
        </View>
      ) : (
        <Text render="p" className="in pl-w">
          {b.line.text}
        </Text>
      )}
      <View className="in pl-a">
        <View className={b.action.primary ? 'pl-b go' : 'pl-b'}>
          <GdButton
            kind={b.action.primary ? 'primary' : 'quiet'}
            label={b.action.label}
            arrow={!b.action.primary}
            role="link"
            todayRow={!desktop}
            onPress={() => onGo(b.href)}
          />
        </View>
      </View>
    </>
  );
