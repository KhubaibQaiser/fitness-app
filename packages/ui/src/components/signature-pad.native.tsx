'use client';

import { forwardRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import { SignatureFrame } from './signature-frame';
import type { SignaturePadProps } from './signature-pad-types';
import { useNativeSignature } from './use-native-signature.native';

/** Phones: the app's drawing surface inside the kit frame; Clear and a theme switch remount it empty. */
export const SignaturePad = forwardRef<TamaguiElement, SignaturePadProps>(function SignaturePad(
  { onChange, error = null, signedStatus = 'Signed', surface: Surface },
  ref,
) {
  const pad = useNativeSignature(onChange);
  if (Surface === null) throw new Error('SignaturePad: phones need the app’s drawing surface');
  return (
    <SignatureFrame
      ref={ref}
      signed={pad.signed}
      error={error}
      signedStatus={signedStatus}
      onClear={pad.clear}
    >
      <Surface
        key={pad.surfaceKey}
        paper={pad.paper}
        ink={pad.ink}
        onChange={pad.onSurfaceChange}
      />
    </SignatureFrame>
  );
});
