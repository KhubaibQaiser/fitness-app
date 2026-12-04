'use client';

import { Card, OutlineButton, Text, TYPE_ROLE_STYLES, YStack } from '@gymos/ui';

/** A chip with no clients says so in a card (the mock's `.zero-card`), with Show all as a small outline button. */
export const TodayEmptyFilter = ({
  title,
  hint,
  onShowAll,
}: {
  title: string;
  hint?: string;
  onShowAll: () => void;
}) => (
  <Card paddingVertical={28} paddingHorizontal={20} gap={6} alignItems="center">
    <Text
      {...TYPE_ROLE_STYLES.headline}
      color="fgPrimary"
      textAlign="center"
      role="heading"
      aria-level={2}
    >
      {title}
    </Text>
    {hint === undefined ? null : (
      <Text {...TYPE_ROLE_STYLES.body} color="fgSecondary" textAlign="center" maxWidth={348}>
        {hint}
      </Text>
    )}
    <YStack marginTop={8}>
      <OutlineButton density="sm" onPress={onShowAll}>
        Show all
      </OutlineButton>
    </YStack>
  </Card>
);
