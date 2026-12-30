'use client';

import { Adapt, Popover, Sheet, Text, YStack } from 'tamagui';
import { MoreHorizontal } from '../../icons';
import {
  gymosSheetFrameRadius,
  gymosSheetOverlayColor,
  gymosSheetTransition,
} from '../gymos-sheet/gymos-sheet-motion';
import { IconButton } from '../icon-button/icon-button';
import { TYPE_ROLE_STYLES } from '../typography';
import { MenuItem } from './components/menu-item';
import type { MenuProps } from './menu-types';
import { useMenu } from './use-menu';

/**
 * A menu behind a 44 px "more" button: a popover on desktop web and a dropdown on Android, both solid
 * `bg.raised` with the overlay shadow, never glass (O66); a bottom sheet named by `title` on phone web.
 * iOS shows the system's action sheet (`menu.ios.tsx`).
 */
export const Menu = ({ label, items, title }: MenuProps) => {
  const menu = useMenu();
  const list = (
    <YStack role="menu" aria-label={label} width="100%" gap={2}>
      {items.map((item) => (
        <MenuItem
          key={item.label}
          item={item}
          tall={menu.tall}
          onSelect={() => menu.select(item)}
        />
      ))}
    </YStack>
  );
  return (
    <Popover open={menu.open} onOpenChange={menu.setOpen} placement="bottom-end" allowFlip>
      {/* asChild: the IconButton is the only press owner (a wrapping trigger lost the tap on SDK 58). */}
      <Popover.Trigger asChild>
        <IconButton
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={menu.open}
          icon={<MoreHorizontal size={20} color="fgPrimary" />}
        />
      </Popover.Trigger>
      <Adapt when={menu.asSheet}>
        <Sheet modal snapPointsMode="fit" dismissOnSnapToBottom transition={gymosSheetTransition}>
          <Sheet.Overlay opacity="1 enter:0 exit:0" backgroundColor={gymosSheetOverlayColor} />
          <Sheet.Handle />
          <Sheet.Container
            role="dialog"
            aria-label={title ?? label}
            padding={12}
            paddingBottom={20}
            gap={4}
          >
            <Sheet.Background
              borderTopStartRadius={gymosSheetFrameRadius}
              borderTopEndRadius={gymosSheetFrameRadius}
              backgroundColor="bgRaised"
            />
            {title ? (
              <Text
                {...TYPE_ROLE_STYLES.label}
                color="fgSecondary"
                paddingHorizontal={12}
                paddingVertical={8}
              >
                {title}
              </Text>
            ) : null}
            <Adapt.Contents />
          </Sheet.Container>
        </Sheet>
      </Adapt>
      <Popover.Content
        borderWidth={1}
        borderColor="borderSubtle"
        borderRadius={10}
        backgroundColor="bgRaised"
        padding={6}
        minWidth={240}
        shadowColor="rgba(22,26,32,0.22)"
        shadowOffset={{ width: 0, height: 12 }}
        shadowRadius={32}
        opacity="enter:0 exit:0"
        scale="enter:0.96 exit:0.96"
      >
        {list}
      </Popover.Content>
    </Popover>
  );
};
