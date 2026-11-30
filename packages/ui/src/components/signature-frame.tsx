'use client';

import { forwardRef, useId, type ReactNode } from 'react';
import { isWeb, Text, XStack, YStack, type TamaguiElement } from 'tamagui';
import { GhostButton } from './buttons';
import { FieldLabel } from './field-label';
import { FieldMessage } from './field-message';
import { TYPE_ROLE_STYLES } from './typography';

export type SignatureFrameProps = {
  signed: boolean;
  /** "Sign in the box to continue." after Continue with no signature. */
  error: string | null;
  /** The state line once signed, e.g. "Signed by Demo client 14 · 23 Nov, 2:05 pm". */
  signedStatus: string;
  onClear: () => void;
  children: ReactNode;
};

/**
 * The pad's frame (kit sheet §8): label, Clear (always shown, never disabled), the 200 px box (240 px from
 * 744 px) named "Client signature" as an image, and the state line under it as its description.
 */
export const SignatureFrame = forwardRef<TamaguiElement, SignatureFrameProps>(
  function SignatureFrame({ signed, error, signedStatus, onClear, children }, ref) {
    const id = useId();
    const ids = { label: `${id}-label`, status: `${id}-status`, error: `${id}-error` };
    const status = signed ? signedStatus : 'Not signed yet';
    return (
      <YStack gap="1-5" width="100%">
        <XStack alignItems="center" justifyContent="space-between" gap="3">
          <FieldLabel id={ids.label}>Client signature</FieldLabel>
          <GhostButton aria-label="Clear signature" onPress={onClear}>
            Clear
          </GhostButton>
        </XStack>
        <YStack
          ref={ref}
          role="img"
          aria-labelledby={ids.label}
          aria-describedby={error ? ids.error : ids.status}
          {...(isWeb
            ? { tabIndex: -1 }
            : {
                accessibilityLabel: 'Client signature',
                accessibilityHint: error ?? status,
              })}
          position="relative"
          width="100%"
          height={isWeb ? '200px tablet:240px desktop:240px' : 200}
          borderWidth={1}
          borderRadius={10}
          borderColor={error ? '$statusDangerBorder' : '$borderControl'}
          backgroundColor="$bgField"
          overflow="hidden"
        >
          <YStack
            position="absolute"
            start={24}
            end={24}
            bottom={48}
            height={1}
            backgroundColor="$borderSubtle"
            pointerEvents="none"
          />
          {signed ? null : (
            <YStack
              position="absolute"
              start={0}
              end={0}
              bottom={20}
              alignItems="center"
              pointerEvents="none"
            >
              <Text {...TYPE_ROLE_STYLES.caption} color="$fgSecondary">
                Sign here with a finger or a mouse
              </Text>
            </YStack>
          )}
          {children}
        </YStack>
        {error ? (
          <FieldMessage
            errorId={ids.error}
            hintId={ids.status}
            error={error}
            hint={null}
            announce
          />
        ) : (
          <Text id={ids.status} {...TYPE_ROLE_STYLES.caption} color="$fgSecondary">
            {status}
          </Text>
        )}
      </YStack>
    );
  },
);
