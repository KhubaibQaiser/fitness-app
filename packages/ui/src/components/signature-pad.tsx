'use client';

import { createElement, forwardRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import { SignatureFrame } from './signature-frame';
import type { SignaturePadProps } from './signature-pad-types';
import { useSignatureCanvas } from './use-signature-canvas';

/** Web: the kit's canvas inside the pad frame. Phones: `signature-pad.native.tsx`. */
export const SignaturePad = forwardRef<TamaguiElement, SignaturePadProps>(function SignaturePad(
  { onChange, error = null, signedStatus = 'Signed' },
  ref,
) {
  const { canvasProps, signed, clear } = useSignatureCanvas(onChange);
  return (
    <SignatureFrame
      ref={ref}
      signed={signed}
      error={error}
      signedStatus={signedStatus}
      onClear={clear}
    >
      {createElement('canvas', canvasProps)}
    </SignatureFrame>
  );
});
