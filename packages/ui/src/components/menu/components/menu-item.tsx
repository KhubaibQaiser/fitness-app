import { Text, XStack } from 'tamagui';
import { pressKeys } from '../../key-press';
import { TYPE_ROLE_STYLES } from '../../typography';
import type { MenuItemSpec } from '../menu-types';

/** A menu item: 44 px on desktop web, 48 px in the phone sheet and on Android; the focus ring sits inset. */
export const MenuItem = ({
  item,
  tall,
  onSelect,
}: {
  item: MenuItemSpec;
  tall: boolean;
  onSelect: () => void;
}) => {
  const Glyph = item.icon;
  const tone = item.destructive ? 'statusDangerText' : 'fgPrimary';
  return (
    <XStack
      role="menuitem"
      tabIndex={0}
      minHeight={tall ? 48 : 44}
      paddingHorizontal={12}
      gap={12}
      alignItems="center"
      borderRadius={6}
      cursor="pointer"
      backgroundColor="transparent hover:bgHover press:bgHover"
      outlineWidth="focus-visible:2px"
      outlineColor="focus-visible:focusRing"
      outlineStyle="focus-visible:solid"
      outlineOffset="focus-visible:-2px"
      onPress={onSelect}
      {...pressKeys(onSelect)}
    >
      {Glyph ? (
        <XStack aria-hidden>
          <Glyph size={18} color={tone} />
        </XStack>
      ) : null}
      <Text {...TYPE_ROLE_STYLES.body} color={tone}>
        {item.label}
      </Text>
    </XStack>
  );
};
