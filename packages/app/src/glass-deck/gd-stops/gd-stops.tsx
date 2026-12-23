'use client';

import type { Ref } from 'react';
import { View } from 'tamagui';
import { gdWebStyle } from '../gd-web-style';
import { GD_STOPS_STYLE_HREF, gdStopsWebCss } from './gd-stops-web-css';
import { useGdStops } from './use-gd-stops';

export const GdStops = <Id extends string>({
  label,
  stops,
  value,
  onChange,
  lineId,
  invalid = false,
  required = false,
  entryRef,
}: {
  label: string;
  stops: readonly { value: Id; label: string }[];
  value: Id | null;
  onChange: (id: Id) => void;
  lineId: string;
  invalid?: boolean;
  required?: boolean;
  entryRef?: Ref<HTMLButtonElement>;
}) => {
  const s = useGdStops(
    stops.map((stop) => stop.value),
    value,
    onChange,
    entryRef,
  );
  return (
    <View
      role="radiogroup"
      aria-label={label}
      aria-required={required}
      aria-describedby={lineId}
      aria-invalid={invalid || undefined}
      className={s.at === null ? 'gd-stops unset' : 'gd-stops'}
      style={gdWebStyle({ ['--v' as string]: s.share })}
    >
      <style href={GD_STOPS_STYLE_HREF} precedence="default">
        {gdStopsWebCss()}
      </style>
      <span className="rail">
        <span className="fill" />
      </span>
      <span className="knob" aria-hidden />
      <span className="stops">
        {stops.map((stop, i) => (
          <button
            key={stop.value}
            type="button"
            role="radio"
            aria-checked={i === s.at}
            aria-label={stop.label}
            tabIndex={i === s.entry ? 0 : -1}
            ref={s.ref(i)}
            onClick={() => s.choose(i)}
            onKeyDown={s.onKeyDown(i)}
          />
        ))}
      </span>
    </View>
  );
};
