'use client';

import type { ComponentProps, ReactNode } from 'react';
import { isWeb } from '@gymos/platform';
import { FormKeyboardRoot, ScrollView, Screen as UiScreen, YStack } from '@gymos/ui';
import { useAppChrome } from './use-app-chrome';

type Props = Omit<ComponentProps<typeof UiScreen>, 'chrome'> & {
  children: ReactNode;
  footer?: ReactNode;
  /** iOS keyboard avoidance. Defaults on when a sticky footer is present. */
  avoidKeyboard?: boolean;
};

/**
 * Screen bound to responsive chrome (tab clearance vs desktop padding).
 * Always scrolls internally — AppShell bounds the viewport height and clips
 * overflow, so every screen (with or without a footer) must own its scroll.
 */
export const AppScreen = ({ children, footer, avoidKeyboard, ...rest }: Props) => {
  const { allowMobileTabBar } = useAppChrome();
  const avoid = avoidKeyboard ?? footer !== undefined;
  const chrome = allowMobileTabBar ? 'mobile' : 'bare';

  return (
    <FormKeyboardRoot fill avoidKeyboard={avoid}>
      <YStack flex={1} minHeight={0} width="100%" backgroundColor="coachCanvas">
        <ScrollView
          flex={1}
          minHeight={0}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          // iOS: the native large title collapses as this scrolls (F6 requirement 4).
          contentInsetAdjustmentBehavior="automatic"
        >
          {/* Web: content starts below the glass top bar and scrolls under it (shell-styles.ts). */}
          {isWeb ? <YStack className="gymos-top-spacer" aria-hidden /> : null}
          <UiScreen
            chrome={chrome}
            flex={0}
            // Tamagui 2 kept the variant's md padding over this base override; v3 needs it spelled out.
            {...(footer !== undefined
              ? { paddingBottom: chrome === 'mobile' ? '4 md:6' : '4' }
              : {})}
            {...rest}
          >
            {children}
          </UiScreen>
        </ScrollView>
        {footer}
      </YStack>
    </FormKeyboardRoot>
  );
};
