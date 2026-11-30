'use client';

import { createElement, useId } from 'react';
import { isWeb, Text, YStack } from 'tamagui';
import { labelRows, ltrIsolate, paceMessage } from './pace-floor';
import { PaceMessageLine } from './pace-message-line';
import { kcalToT, positionedTicks, type PaceSliderWarning } from './pace-slider-math';
import { PaceTrack } from './pace-track';
import { TYPE_ROLE_STYLES } from './typography';
import type { KitHaptic } from './use-grams-stepper';
import { usePaceSlider } from './use-pace-slider';

export type { PaceSliderWarning };
export type PaceSliderTone = 'deficit' | 'surplus' | 'neutral';
export type PaceSliderTick = { value: number; label: string };

type Props = {
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
  /** Named stops from F2's pace formatter: Gentle · Standard · Aggressive (O91). */
  ticks: readonly PaceSliderTick[];
  tone?: PaceSliderTone;
  /** The value in words, also read as `aria-valuetext`: "Standard · 0.5 kg a week · 1,890 kcal a day". */
  valueText: string;
  /** The pace view's warning: "beyond" the furthest named stop, or a "custom" pace. */
  warning?: PaceSliderWarning;
  /** The client's calorie floor: the thumb stops there (O66). */
  floor?: number;
  /** `select` and `bound` ticks (F4); the app passes `haptic` from `@gymos/platform`. */
  onHaptic?: (event: KitHaptic) => void;
};

const KCAL = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });

/** A number-and-unit run in an LTR isolate: `<bdi dir="ltr">` on web, U+2066 … U+2069 on native. */
const isolated = (text: string) =>
  isWeb ? createElement('bdi', { dir: 'ltr' }, text) : ltrIsolate(text);

/**
 * The pace slider (kit sheet §2): its "Pace" label (also its accessible name), the value in words, the
 * labelled floor marker when the floor is on the track, the track and its labelled stops, and one message:
 * the floor as the field error, main's "beyond" and "custom" warnings, or the helper naming the floor.
 * The thumb stops at the floor; the coach can't go past it.
 */
export const PaceSlider = ({
  min,
  max,
  value,
  onChange,
  ticks,
  tone = 'deficit',
  valueText,
  warning = 'none',
  floor,
  onHaptic,
}: Props) => {
  const labelId = useId();
  const messageId = useId();
  const invert = tone === 'deficit';
  const slider = usePaceSlider({ min, max, value, onChange, ticks, floor, invert, onHaptic });
  // F2's grouping (en-PK, as `lib/format` uses), never the runtime's default locale (issue #201).
  const floorText = floor === undefined ? '' : `${KCAL.format(floor)} kcal`;
  const marks = positionedTicks(ticks, min, max, invert);
  const rows = labelRows(marks.map((mark) => mark.t));
  const furthest = marks.reduce<(typeof marks)[number] | undefined>(
    (best, mark) => (best === undefined || mark.t > best.t ? mark : best),
    undefined,
  );
  const message = paceMessage({
    value,
    floor,
    floorInRange: slider.floorT !== null,
    floorText,
    warning,
    furthestLabel: furthest?.label ?? '',
  });
  const atFloor = slider.floorT !== null && value === floor;

  return (
    <YStack gap={4} width="100%" maxWidth={480}>
      <Text id={labelId} {...TYPE_ROLE_STYLES.label} color="$fgPrimary">
        Pace
      </Text>
      <Text {...TYPE_ROLE_STYLES.body} fontWeight="500" color="$fgPrimary">
        {valueText}
      </Text>
      {slider.floorT === null ? null : (
        <YStack height={16} marginHorizontal={14} aria-hidden>
          <YStack position="absolute" start={`${slider.floorT * 100}%`} width={0}>
            <Text
              position="absolute"
              end={-1}
              paddingEnd={6}
              borderInlineEndWidth={2}
              borderInlineEndStyle="solid"
              borderInlineEndColor="$statusDangerText"
              whiteSpace="nowrap"
              {...TYPE_ROLE_STYLES.caption}
              fontWeight="600"
              color="$statusDangerText"
            >
              Floor · {isolated(floorText)}
            </Text>
          </YStack>
        </YStack>
      )}
      <YStack
        ref={(node) => {
          slider.trackRef.current = node;
        }}
        marginHorizontal={14}
        role="slider"
        tabIndex={0}
        {...(isWeb ? { 'aria-labelledby': labelId } : { accessibilityLabel: 'Pace' })}
        aria-valuemin={Math.min(min, max)}
        aria-valuemax={Math.max(min, max)}
        aria-valuenow={value}
        aria-valuetext={`${valueText}${atFloor ? ', at the floor' : ''}`}
        {...(message === null ? {} : { 'aria-describedby': messageId })}
        cursor="pointer"
        userSelect="none"
        style={{ touchAction: 'none' }}
        {...slider.handlers}
      >
        <PaceTrack t={slider.t} floorT={slider.floorT} stops={marks.map((mark) => mark.t)} />
      </YStack>
      <YStack height={rows.includes(1) ? 32 : 16} marginHorizontal={14} aria-hidden>
        {marks.map((mark, i) => (
          <YStack
            key={mark.label}
            position="absolute"
            start={`${kcalToT(mark.value, min, max, invert) * 100}%`}
            top={rows[i] === 1 ? 16 : 0}
            width={0}
            alignItems="center"
          >
            <Text whiteSpace="nowrap" {...TYPE_ROLE_STYLES.caption} color="$fgSecondary">
              {mark.label}
            </Text>
          </YStack>
        ))}
      </YStack>
      {message === null ? null : <PaceMessageLine id={messageId} message={message} />}
    </YStack>
  );
};
