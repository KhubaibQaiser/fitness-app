'use client';

import type { CSSProperties, RefObject } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { NBSP } from '../../../../lib/format/dates';
import { READ_FAILURE_LINE } from '../../plan-deck-view';
import type { PlanDeckView } from '../../plan-deck-view';
import type { NewDraftFailure } from '../../use-plan-deck-new-draft';
import { PlanDeckNotSaved } from '../plan-deck-not-saved';

/** The macro bar's and its key's shades: `ink` at 85, 45 and 20% (shared 9.27). */
const SHADE = { protein: '85%', carbs: '45%', fat: '20%' } as const;
const WORD = { protein: 'protein', carbs: 'carbs', fat: 'fat' } as const;
type MacroStyle = CSSProperties & { '--a': string };
const CHIP_CLASS = { live: 'chip', flag: 'chip flg', draft: 'chip off' } as const;

/**
 * The head (design 5.3, v5 17.3): the plan as the page's one heading with its chip (and "version n" when it has a
 * name), the day's energy, the macro bar and its key, and the draft or review line. No dates (they are in Versions)
 * and no PDF (it is in More). Every figure is the API's.
 */
export const PlanDeckHead = ({
  v,
  review = null,
  reviewRef,
  planLine = null,
  notice = null,
  onReread = null,
  draftFailure = null,
}: {
  v: PlanDeckView;
  review?: { label: string; isHeld: boolean; onPress: () => void } | null;
  reviewRef?: RefObject<HTMLButtonElement | null>;
  planLine?: { text: string; warn: boolean } | null;
  notice?: string | null;
  onReread?: (() => void) | null;
  draftFailure?: NewDraftFailure | null;
}) => (
  <>
    <View className="pl-h">
      <Text render="h1" tabIndex={-1}>
        {v.heading}
      </Text>
      <i className={CHIP_CLASS[v.chip.tone]}>
        <i />
        {v.chip.label}
      </i>
      {v.version === null ? null : <Text className="cap">{v.version}</Text>}
    </View>
    <View className="metric">
      <span className="num">{v.kcal}</span>
      <span className="unit">kcal</span>
      <Text className="cap">a day</Text>
    </View>
    {v.liveEnergy === null ? null : (
      <Text render="p" className="cap">
        {v.liveEnergy}
      </Text>
    )}
    <View className="mbar" role="img" aria-label={v.barName}>
      {v.macros.map((m) => {
        const style: MacroStyle = { flexGrow: m.kcal, '--a': SHADE[m.id] };
        return <i key={m.id} style={style} />;
      })}
    </View>
    <Text render="p" className="mac">
      {v.macros.map((m) => {
        const style: MacroStyle = { '--a': SHADE[m.id] };
        return (
          <span key={m.id}>
            <i style={style} />
            <b>{`${m.grams}${NBSP}g`}</b> {WORD[m.id]}
          </span>
        );
      })}
      <span>
        <b>{`${v.fibreG}${NBSP}g`}</b> fibre
      </span>
    </Text>
    {v.line === null ? null : v.line.warn ? (
      <View className="pl-w al">
        <GdIcon name="alert" use="kind" color="currentColor" />
        <Text>{v.line.text}</Text>
      </View>
    ) : (
      <Text render="p" className="pl-w">
        {v.line.text}
      </Text>
    )}
    {draftFailure === null ? null : (
      <PlanDeckNotSaved line={draftFailure.text} onRetry={draftFailure.onRetry} isWide />
    )}
    {planLine === null ? null : planLine.warn ? (
      <View className="pl-w al ln">
        <GdIcon name="alert" use="kind" color="currentColor" />
        <Text>{planLine.text}</Text>
      </View>
    ) : (
      <Text render="p" className="pl-w ln">
        {planLine.text}
      </Text>
    )}
    {notice === null ? null : (
      <View className="pl-w al" role="alert">
        <GdIcon name="alert" use="kind" color="currentColor" />
        <span>{notice}</span>
      </View>
    )}
    {onReread === null ? null : (
      <PlanDeckNotSaved line={READ_FAILURE_LINE.again} onRetry={onReread} />
    )}
    {review === null ? null : (
      <View className="pl-a">
        <button
          ref={reviewRef}
          type="button"
          className="act a-go"
          aria-haspopup="dialog"
          aria-disabled={review.isHeld || undefined}
          onClick={review.onPress}
        >
          {review.label}
          <GdIcon name="rightArrow" use="default" color="currentColor" />
        </button>
      </View>
    )}
  </>
);
