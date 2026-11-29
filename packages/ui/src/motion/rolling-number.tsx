'use client';

import { Text, XStack, YStack } from 'tamagui';
import { DIGIT_ROW_DIRECTION, DIGITS, rollOffset } from './rolling-number-columns';
import { highlight } from './tokens';
import type { RollingNumberProps } from './types';
import { useRollingNumber } from './use-rolling-number';

/**
 * Web: each digit column is a 0–9 stack moved by a CSS transform transition, so a new value
 * mid-roll retargets from wherever the column is. Screen readers get only the final value.
 */
export const RollingNumber = (props: RollingNumberProps) => {
  const { text, columns, roll, washKey, line, glyph } = useRollingNumber(props);
  const rollClass = roll ? `gymos-motion-roll gymos-motion-roll-${props.duration ?? 'fast'}` : '';

  return (
    <XStack position="relative" alignSelf="flex-start">
      <Text className="gymos-visually-hidden">{text}</Text>
      {/* A new key per marked change replays the wash; nothing else mounts it. */}
      {washKey > 0 ? (
        <YStack
          key={washKey}
          className="gymos-motion-wash"
          position="absolute"
          inset={0}
          borderRadius={4}
          backgroundColor={highlight.color}
          aria-hidden
        />
      ) : null}
      {/* Digits read left to right in every locale, so "128" stays "128" under RTL. */}
      <XStack aria-hidden direction={DIGIT_ROW_DIRECTION}>
        {columns.map((column) =>
          column.kind === 'static' ? (
            <Text key={column.key} {...glyph}>
              {column.char}
            </Text>
          ) : (
            <YStack key={column.key} height={line} overflow="hidden">
              <YStack className={rollClass} y={rollOffset(column.digit, line)}>
                {DIGITS.map((digit) => (
                  <Text key={digit} {...glyph}>
                    {digit}
                  </Text>
                ))}
              </YStack>
            </YStack>
          ),
        )}
      </XStack>
    </XStack>
  );
};
