'use client';

import { Icon, Search, Text, XStack } from '@gymos/ui';

const hint = (key: string) => (
  <Text
    key={key}
    // The mocks' `.kbd`: 600 at 12 px, at least 22 px square with its 1 px border. Its 16 px line sits
    // centred in the 20 px inside, which one 20 px line draws the same; in px, since a bare number multiplies.
    fontSize={12}
    fontWeight="600"
    lineHeight="20px"
    textAlign="center"
    minWidth={22}
    height={22}
    color="fgSecondary"
    borderWidth={1}
    // The mocks' `--ctlBorder` at its root value, `border.control`, on `bg.surface`.
    borderColor="borderControl"
    backgroundColor="bgSurface"
    borderRadius={4}
    paddingHorizontal={6}
    aria-hidden
  >
    {key}
  </Text>
);

/**
 * A button shaped like a field (O71): its text on the opaque `bg.field`, its edge `border.controlStrong`
 * (O55), with both hints. It opens the same palette as `/` and the shortcut.
 */
export const PaletteSearchField = ({
  shortcut,
  onPress,
}: {
  shortcut: string;
  onPress: () => void;
}) => (
  <XStack
    className="gymos-from-tablet"
    role="button"
    tabIndex={0}
    aria-label={`Search clients and actions (${shortcut})`}
    onPress={onPress}
    // A div with role="button" gets no keyboard activation of its own.
    onKeyDown={(e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      onPress();
    }}
    alignItems="center"
    gap="2"
    // The F6 and S02 mocks' `.srch`.
    width={380}
    flexShrink={1}
    minHeight={40}
    paddingHorizontal="3"
    // The mocks' `--radiusMd`, 10 px, as the kit's field box; `radiusControl` is the frozen 8.
    borderRadius={10}
    backgroundColor="bgField"
    borderWidth={1}
    borderColor="borderControlStrong"
    cursor="pointer"
  >
    <Icon icon={Search} size={18} color="fgSecondary" />
    <Text flex={1} fontSize={14} color="fgSecondary" numberOfLines={1}>
      Search clients and actions
    </Text>
    {hint('/')}
    {hint(shortcut)}
  </XStack>
);
