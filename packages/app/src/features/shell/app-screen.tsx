'use client';

import type { ComponentProps, ReactNode } from 'react';
import { isWeb } from '@gymos/platform';
import { FormKeyboardRoot, ScrollView, Screen as UiScreen, YStack } from '@gymos/ui';
import { TaskClientLine } from './task-client-line';
import { useAppScreen } from './use-app-screen';

type Props = Omit<ComponentProps<typeof UiScreen>, 'chrome'> & {
  children: ReactNode;
  footer?: ReactNode;
  /** iOS keyboard avoidance. Defaults on when a sticky footer is present. */
  avoidKeyboard?: boolean;
};

/**
 * Screen bound to its own route's chrome. Always scrolls internally: the shell bounds the viewport
 * height, so every screen (with or without a footer) owns its scroll.
 */
export const AppScreen = ({ children, footer, avoidKeyboard, ...rest }: Props) => {
  const { allowMobileTabBar, bottomInset, avoid, chrome, taskClientId } = useAppScreen(
    footer !== undefined,
    avoidKeyboard,
  );

  const scroll = (
    <ScrollView
      flex={1}
      minHeight={0}
      backgroundColor="coachCanvas"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      // iOS: the native large title collapses as this scrolls (F6 requirement 4).
      contentInsetAdjustmentBehavior="automatic"
    >
      {/* Web: content starts below the glass top bar and scrolls under it (shell-styles.ts). */}
      {isWeb ? <YStack className="gymos-top-spacer" aria-hidden /> : null}
      {/* Web from 744 px names the client in the breadcrumbs instead. */}
      {taskClientId === null ? null : (
        <YStack {...(isWeb ? { className: 'gymos-below-tablet' } : {})}>
          <TaskClientLine clientId={taskClientId} />
        </YStack>
      )}
      <UiScreen
        chrome={chrome}
        flex={0}
        // Tamagui 2 kept the variant's md padding over this base override; v3 needs it spelled out.
        {...(footer !== undefined ? { paddingBottom: chrome === 'mobile' ? '4 md:6' : '4' } : {})}
        {...rest}
      >
        {children}
      </UiScreen>
    </ScrollView>
  );

  // iOS tracks the screen's first scroll view for the collapsing large title, so a plain screen is it.
  if (footer === undefined && !avoid) return scroll;

  return (
    <FormKeyboardRoot fill avoidKeyboard={avoid}>
      <YStack flex={1} minHeight={0} width="100%" backgroundColor="coachCanvas">
        {scroll}
        {footer === undefined ? null : allowMobileTabBar ? (
          footer
        ) : (
          // No tab bar on a task screen: the footer reaches the bottom edge past the home indicator.
          <YStack
            backgroundColor="elevatedBg"
            {...(isWeb ? { className: 'gymos-safe-bottom' } : { paddingBottom: bottomInset })}
          >
            {footer}
          </YStack>
        )}
      </YStack>
    </FormKeyboardRoot>
  );
};
