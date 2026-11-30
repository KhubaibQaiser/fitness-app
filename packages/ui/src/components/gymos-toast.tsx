'use client';

import { Platform } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';
import { FadeIn } from '../motion/fade-in';
import { useToast } from '../motion/use-toast';
import { GhostButton } from './buttons';

type GymosToastProps = {
  show: boolean;
  children: string;
  /** Called when the toast times out (4 s, or 6 s with an action) or its action is pressed. */
  onDismiss: () => void;
  /** For example Undo, where an undo exists. */
  action?: { label: string; onPress: () => void };
  /** Material's snackbar on Android, a toast elsewhere. */
  variant?: 'toast' | 'snackbar';
  /** Phone only: distance from the bottom edge, so the toast sits above a tab bar. */
  bottomInset?: number;
};

/**
 * Toast and snackbar (motion.md §5.11): bottom right on desktop, above the tab bar on a phone. It
 * rises in over 220 ms and fades out over 140 ms (fades only under reduced motion), never takes
 * focus, and gets no haptic. The live region stays mounted so each new message is announced.
 */
export const GymosToast = ({
  show,
  children,
  onDismiss,
  action,
  variant = Platform.OS === 'android' ? 'snackbar' : 'toast',
  bottomInset = 16,
}: GymosToastProps) => {
  const { pause, resume } = useToast(show, children, action !== undefined, onDismiss);
  const snackbar = variant === 'snackbar';

  return (
    <YStack
      position="absolute"
      left={0}
      right={0}
      bottom={`${bottomInset}px md:24px`}
      paddingHorizontal="4 md:6"
      alignItems="stretch md:flex-end"
      pointerEvents="box-none"
      zIndex={40}
      role="status"
      // React Native maps aria-live to Android's live region; on web it is the attribute itself.
      aria-live="polite"
    >
      <FadeIn visible={show}>
        <XStack
          alignItems="center"
          gap="3"
          minHeight={48}
          maxWidth={snackbar ? '100%' : 400}
          paddingStart="4"
          paddingEnd={action ? '1' : '4'}
          paddingVertical="1"
          borderRadius={snackbar ? 4 : 12}
          backgroundColor={snackbar ? 'bgInverse' : 'bgRaised'}
          borderWidth={snackbar ? 0 : 1}
          borderColor="borderSubtle"
          onMouseEnter={pause}
          onMouseLeave={resume}
        >
          <Text flex={1} fontSize={14} color={snackbar ? 'fgInverse' : 'fgPrimary'}>
            {children}
          </Text>
          {action ? (
            <GhostButton
              color={snackbar ? 'fgInverse' : 'actionWashText'}
              fontWeight="600"
              onFocus={pause}
              onBlur={resume}
              onPress={() => {
                action.onPress();
                onDismiss();
              }}
            >
              {action.label}
            </GhostButton>
          ) : null}
        </XStack>
      </FadeIn>
    </YStack>
  );
};
