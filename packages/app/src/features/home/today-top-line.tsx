'use client';

import { RollingNumber, Text, TYPE_ROLE_STYLES, XStack } from '@gymos/ui';

/**
 * "7 check‑ins overdue · 1 draft plan waiting to publish · 0 red flags": three fixed parts, a zero
 * part quieter. It breaks only after a "·"; a part wraps inside itself only when wider than the line.
 */
export const TodayTopLine = ({ parts }: { parts: { count: number; words: string }[] }) => (
  <XStack flexWrap="wrap" columnGap="2" rowGap="1">
    {parts.map((part, i) => {
      const color = part.count === 0 ? 'fgSecondary' : 'fgPrimary';
      return (
        <XStack key={part.words} flexShrink={1} alignItems="baseline" gap="1-5">
          <RollingNumber
            value={part.count}
            // The headline role's 16/22 (17 on iOS); RollingNumber takes one number.
            fontSize={16}
            lineHeight={22}
            fontWeight="600"
            color={color}
          />
          <Text {...TYPE_ROLE_STYLES.headline} color={color} flexShrink={1}>
            {part.words}
            {i < parts.length - 1 ? (
              // The mock's `.sep`: quieter than the words, whatever the part's colour.
              <Text aria-hidden color="fgSecondary" marginStart={2}>
                {' ·'}
              </Text>
            ) : null}
          </Text>
        </XStack>
      );
    })}
  </XStack>
);
