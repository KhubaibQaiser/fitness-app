'use client';

import { View } from 'tamagui';
import { gdWebStyle } from '../../../glass-deck/gd-web-style';
import { BMI_BANDS } from '../tools-results';

const CUTS = [18.5, 25, 30] as const;
/** 4% of the width per BMI unit, from 15 (shared 9.38). */
const at = (bmi: number) => (bmi - 15) * 4;

/** The BMI band scale (shared 9.38): four bands, the cut points, and a marker that glides. Hidden from assistive technology. */
export const ToolsBmiScale = ({ marker }: { marker: number | null }) => (
  <View className="scale sk" aria-hidden>
    {BMI_BANDS.map((b) => (
      <View
        key={b.name}
        className="bd"
        style={gdWebStyle({
          start: `calc(${at(b.from)}% + 1px)`,
          width: `calc(${at(b.to) - at(b.from)}% - 2px)`,
          backgroundColor: `var(--gd-${b.tone})`,
        })}
      />
    ))}
    {CUTS.map((c) => (
      <span key={c} className="tk" style={{ insetInlineStart: `${at(c)}%` }}>
        {c}
      </span>
    ))}
    <View
      className={marker === null ? 'mk no' : 'mk'}
      style={{ start: `${(marker ?? 0) * 100}%` }}
    />
  </View>
);
