import { useState } from 'react';
import { Platform } from 'react-native';
import { useMedia } from 'tamagui';
import type { MenuItemSpec } from './menu-types';

/** The menu's open state; on web below 744 px it opens as a bottom sheet (O66), elsewhere as a popover. */
export const useMenu = () => {
  const [open, setOpen] = useState(false);
  const media = useMedia();
  const web = Platform.OS === 'web';
  const asSheet = web && !media.tablet && !media.desktop;
  return {
    open,
    setOpen,
    asSheet,
    tall: asSheet || Platform.OS === 'android',
    select: (item: MenuItemSpec) => {
      setOpen(false);
      item.onSelect();
    },
  };
};
