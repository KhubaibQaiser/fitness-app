'use client';

import type { ComponentProps, ReactNode } from 'react';
import { RefreshControl } from 'react-native';
import { GlassSurface, isWeb } from '@gymos/platform';
import { FormKeyboardRoot, ScrollView, Screen as UiScreen, YStack } from '@gymos/ui';
import type { AppRouteChromePolicy } from '../../route-chrome-policy';
import { TaskClientLine } from '../../task-client-line';
import {
  beforePinnedPadding,
  pinnedSlotPadding,
  pinnedStickyIndex,
  useAppScreen,
} from '../../use-app-screen';

export type AppScreenProps = Omit<ComponentProps<typeof UiScreen>, 'chrome'> & {
  children: ReactNode;
  footer?: ReactNode;
  /** iOS keyboard avoidance. Defaults on when a sticky footer is present. */
  avoidKeyboard?: boolean;
  /** Native pull to refresh: the system control, no haptic. Web passes nothing (no pull gesture). */
  onRefresh?: () => void;
  refreshing?: boolean;
  /**
   * A filter chip row, say. Pinned under the title on glass: on native, and on phone-width web as one
   * glass surface with the top bar (not after a task screen's client line on web).
   */
  pinnedHeader?: ReactNode;
  /**
   * Content that scrolls above the pinned header, with the screen's top and side padding (Today's scope
   * switch and top line). The header then sits under it at rest and pins once it reaches the bar.
   */
  beforePinned?: ReactNode;
};

/**
 * `AppScreen`'s drawing, from a route it is given (`AppScreen` reads it). Always scrolls internally: the shell
 * bounds the viewport height, so every screen (with or without a footer) owns its scroll.
 */
export const AppScreenBody = ({
  policy,
  taskClientId,
  children,
  footer,
  avoidKeyboard,
  onRefresh,
  refreshing = false,
  pinnedHeader,
  beforePinned,
  taskLine,
  ...rest
}: AppScreenProps & {
  policy: AppRouteChromePolicy;
  taskClientId: string | null;
  /** The client line, when the client is not known yet: a static shell's own leaf (`AppScreen`). */
  taskLine?: ReactNode;
}) => {
  // With content above it, the header is in the flow at rest and takes its glass only once pinned.
  const tracksStuck = pinnedHeader !== undefined && beforePinned !== undefined;
  const {
    allowMobileTabBar,
    bottomInset,
    sideInsets,
    avoid,
    chrome,
    refreshTint,
    StickyHeader,
    measureBarOverlap,
    stuck,
    stuckSentinel,
    measurePinnedY,
    trackPinned,
  } = useAppScreen(policy, taskClientId, footer !== undefined, avoidKeyboard, tracksStuck);
  // Web glass reaches up from the header behind the bar, so a client line above it would sit under the
  // glass: after one, the header scrolls with the content (no screen pins chips under a client line yet).
  const webPinned = isWeb && taskClientId === null;
  const line = taskClientId === null ? taskLine : <TaskClientLine clientId={taskClientId} />;

  const scroll = (
    <ScrollView
      flex={1}
      minHeight={0}
      backgroundColor="coachCanvas"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      // iOS: the native large title collapses as this scrolls (F6 requirement 4).
      contentInsetAdjustmentBehavior="automatic"
      // iOS: with no footer the scroll view insets itself for the keyboard, so it can stay the root.
      automaticallyAdjustKeyboardInsets={avoid && footer === undefined}
      // Native, on a pushed screen: the content clears the iPad's open sidebar in landscape.
      contentContainerStyle={sideInsets}
      // Native only: React Native Web has no pull gesture, and its ScrollView wraps itself in a copy of its style.
      {...(onRefresh !== undefined &&
        !isWeb &&
        refreshTint !== undefined && {
          refreshControl: (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={refreshTint}
              colors={[refreshTint]}
            />
          ),
        })}
      // Native: the pinned header follows the client line and `beforePinned`, when they are there, and sticks
      // under the native bar, not at the scroll view's top edge behind a large title's bar. Web pins it with CSS.
      {...(pinnedHeader !== undefined &&
        !isWeb && {
          stickyHeaderIndices: [
            pinnedStickyIndex(taskClientId !== null, beforePinned !== undefined),
          ],
          StickyHeaderComponent: StickyHeader,
          onLayout: measureBarOverlap,
          // No throttle to set: React Native reports every scroll event when a header is sticky.
          ...(tracksStuck && { onScroll: trackPinned }),
        })}
    >
      {/* Web: content starts below the glass top bar and scrolls under it (shell-styles.ts). */}
      {isWeb ? <YStack className="gymos-top-spacer" aria-hidden /> : null}
      {/* Web from 744 px names the client in the breadcrumbs instead. */}
      {line === undefined ? null : (
        <YStack {...(isWeb ? { className: 'gymos-below-tablet' } : {})}>{line}</YStack>
      )}
      {beforePinned === undefined ? null : (
        // In the flow above the pinned header, where the screen's content would start.
        <YStack
          {...beforePinnedPadding(isWeb)}
          {...(tracksStuck && !isWeb ? { onLayout: measurePinnedY } : {})}
        >
          {beforePinned}
        </YStack>
      )}
      {webPinned && tracksStuck ? (
        // The line `useAppScreen` watches. It takes no room: the header starts at its top edge.
        <YStack
          ref={stuckSentinel}
          className="gymos-pinned-sentinel"
          // The phone CSS lifts it with `top`, which needs a position.
          position="relative"
          height={1}
          marginBottom={-1}
          pointerEvents="none"
          aria-hidden
        />
      ) : null}
      {pinnedHeader === undefined ? null : (
        // Lines up with the screen's content padding. Web pins it on phones only (shell-styles.ts).
        <YStack
          {...pinnedSlotPadding(isWeb)}
          {...(webPinned
            ? { className: 'gymos-pinned-header', zIndex: 20, ...(stuck && { 'data-stuck': '' }) }
            : {})}
        >
          {isWeb && !webPinned ? null : (
            // F3's sticky-header glass, which iOS draws in F6's header material. Web, phones only: one
            // surface with the top bar, reaching up behind it as the bar drops its own (S02 mock, F3's two
            // layers); wider, the chips sit on the canvas. Only once stuck: web's CSS reads `data-stuck`,
            // native hides the layer, with no fade (nothing animates during a scroll). Native: the layer
            // reaches 1 pt up behind the bar. The header pins at the navigator's estimate of the bar's end
            // (`collapsedBarBottom`), and the real bar can end a pixel higher (100.33 pt against 100.67 on
            // an iPhone 16 Pro), which showed a row of the page between the two.
            <YStack
              position="absolute"
              inset={0}
              zIndex={-1}
              {...(isWeb
                ? { className: 'gymos-pinned-glass gymos-below-tablet' }
                : { top: -1, ...(stuck ? {} : { opacity: 0 }) })}
            >
              <GlassSurface surface="stickyHeader" overlay="none" flex={1} />
            </YStack>
          )}
          {webPinned ? (
            // The chips' view-transition group (shell-styles.ts). The header itself takes no name, so the
            // glass behind the chips still blurs the page.
            <YStack className="gymos-pinned-content">{pinnedHeader}</YStack>
          ) : (
            pinnedHeader
          )}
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

  // iOS tracks the screen's first scroll view for the collapsing large title, so without a footer
  // it is the root, even when it avoids the keyboard.
  if (footer === undefined) return scroll;

  return (
    <FormKeyboardRoot fill avoidKeyboard={avoid}>
      <YStack flex={1} minHeight={0} width="100%" backgroundColor="coachCanvas">
        {scroll}
        {allowMobileTabBar ? (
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
