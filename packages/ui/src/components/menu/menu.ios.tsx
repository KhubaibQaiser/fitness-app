'use client';

import { ActionSheetIOS } from 'react-native';
import { useTheme, useThemeName } from 'tamagui';
import { MoreHorizontal } from '../../icons';
import { IconButton } from '../icon-button/icon-button';
import type { MenuProps } from './menu-types';

/**
 * iOS: the system's own action sheet, with its material (O66), the owner's interim choice over the system
 * context menu. Labels take the theme's `fg.primary`, with the sheet in the app's own mode so they keep their
 * contrast; destructive items are the system's danger red and Cancel is bold, never the brand tint; the system
 * names the sheet by `title`.
 */
export const Menu = ({ label, items, title }: MenuProps) => {
  const tintColor = String(useTheme().fgPrimary?.val);
  const userInterfaceStyle = useThemeName().startsWith('dark') ? 'dark' : 'light';
  const open = () => {
    const destructiveButtonIndex = items.flatMap((item, i) => (item.destructive ? [i] : []));
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [...items.map((item) => item.label), 'Cancel'],
        cancelButtonIndex: items.length,
        destructiveButtonIndex,
        title,
        tintColor,
        userInterfaceStyle,
      },
      (index) => items[index]?.onSelect(),
    );
  };
  return (
    <IconButton
      aria-label={label}
      aria-haspopup="menu"
      onPress={open}
      icon={<MoreHorizontal size={20} color="fgPrimary" />}
    />
  );
};
