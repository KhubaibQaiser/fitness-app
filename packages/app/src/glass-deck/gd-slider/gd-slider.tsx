'use client';

import { View } from 'tamagui';
import { GD_SLIDER_STYLE_HREF, gdSliderWebCss } from './gd-slider-web-css';
import { useGdSlider } from './use-gd-slider';

export type GdSliderProps = {
  /** The slider's accessible name ("Activity level", "Calorie target"). */
  name: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
  /** The value in words (`aria-valuetext`). */
  valueText: string;
  /** Named stops, drawn as ticks above the rail. */
  ticks: readonly number[];
  /** A floor inside the range, drawn as a `flag` tick below the rail. */
  floor?: number | null | undefined;
  /** Where the filled part starts (activity: the left end; the calorie target: TDEE). */
  fillFrom: number;
  /** Arrow and Page keys move by these (the calorie target: 10 and 100 kcal); else the native step of 1. */
  keySteps?: { arrow: number; page: number } | undefined;
  /** Waiting (no body details yet): opacity .4, no input. */
  waiting?: boolean;
};

/**
 * Web: the labelled slider (shared design.md 9.35): a rail with named stops and a knob over an invisible native
 * range input, so the keyboard and screen readers get a real slider. A choice that moves the value glides the
 * knob and the fill (390 ms, control spring); a drag cuts. The knob grows to 1.14 while held.
 */
export const GdSlider = ({
  name,
  min,
  max,
  value,
  onChange,
  valueText,
  ticks,
  floor,
  fillFrom,
  keySteps,
  waiting = false,
}: GdSliderProps) => {
  const s = useGdSlider({ min, max, value, fillFrom, keySteps, waiting, onChange });
  return (
    <View className={s.className}>
      <style href={GD_SLIDER_STYLE_HREF} precedence="default">
        {gdSliderWebCss()}
      </style>
      <View className="rail">
        <View className="fill" style={s.fill} />
      </View>
      <View className="tks" aria-hidden>
        {ticks.map((t, i) => (
          // Stops can coincide (Maintain): keyed by place.
          <View key={i} className="tk" style={{ start: s.spot(t) }} />
        ))}
        {floor !== null && floor !== undefined && floor > min && floor < max ? (
          <View className="tk fl" style={{ start: s.spot(floor) }} />
        ) : null}
      </View>
      <View className="knob" style={{ start: `calc(${s.v} * (100% - 28px))` }} />
      <input
        type="range"
        aria-label={name}
        aria-valuetext={valueText}
        min={min}
        max={max}
        step={1}
        value={value}
        disabled={waiting}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
        onPointerDown={s.hold}
        onPointerUp={s.release}
        onPointerCancel={s.release}
        onKeyDown={s.onKeyDown}
      />
    </View>
  );
};
