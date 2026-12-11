'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import type { PlanDeckView } from './plan-deck-view';

/** The macro bar's and its key's shades: `ink` at 85, 45 and 20% (shared 9.27). */
const SHADE = { protein: '85%', carbs: '45%', fat: '20%' } as const;
const WORD = { protein: 'protein', carbs: 'carbs', fat: 'fat' } as const;
const CHIP_CLASS = { live: 'chip', flag: 'chip flg', draft: 'chip off' } as const;

/**
 * The head (design 5.3): the plan as the page's one heading with its chip and caption, the day's energy, the macro
 * bar and its key, the draft or review line, and on a live plan the PDF button. Every figure is the API's.
 */
export const PlanDeckHead = ({
  v,
  pdfBusy,
  pdfError,
  onPdf,
}: {
  v: PlanDeckView;
  pdfBusy: boolean;
  /** A failed download, said under the button until the next try (the file draws no failed state). */
  pdfError: string | null;
  onPdf: () => void;
}) => (
  <>
    <View className="pl-h">
      <Text render="h1">{v.heading}</Text>
      <i className={CHIP_CLASS[v.chip.tone]}>
        <i />
        {v.chip.label}
      </i>
      <span className="cap">{v.caption}</span>
    </View>
    <View className="metric">
      <span className="num">{v.kcal}</span>
      <span className="unit">kcal</span>
      <span className="cap">a day</span>
    </View>
    <View className="mbar" role="img" aria-label={v.barName}>
      {v.macros.map((m) => (
        <i key={m.id} style={{ flexGrow: m.kcal, '--a': SHADE[m.id] } as never} />
      ))}
    </View>
    <p className="mac">
      {v.macros.map((m) => (
        <span key={m.id}>
          <i style={{ '--a': SHADE[m.id] } as never} />
          <b>{m.grams} g</b> {WORD[m.id]}
        </span>
      ))}
      <span>
        <b>{v.fibreG} g</b> fibre
      </span>
    </p>
    {v.line === null ? null : v.line.warn ? (
      <View className="pl-w al">
        <GdIcon name="alert" use="kind" color="currentColor" />
        <span>{v.line.text}</span>
      </View>
    ) : (
      <p className="pl-w">{v.line.text}</p>
    )}
    {v.pdf ? (
      <View className="pl-a">
        <button
          type="button"
          className="act quiet ic"
          aria-label="Download the plan as a PDF"
          aria-busy={pdfBusy}
          onClick={onPdf}
        >
          <GdIcon name="dl" color="currentColor" />
        </button>
      </View>
    ) : null}
    {v.pdf ? (
      <p className="pl-e" role="alert">
        {pdfError}
      </p>
    ) : null}
  </>
);
