'use client';

import { forwardRef, useState } from 'react';
import type { TamaguiElement } from 'tamagui';
import { SignatureFrame } from './signature-frame';
import type { SignaturePadProps } from './signature-pad-types';

/** Phones: the app's drawing surface inside the kit frame; Clear remounts it empty. */
export const SignaturePad = forwardRef<TamaguiElement, SignaturePadProps>(function SignaturePad(
  { onChange, error = null, signedStatus = 'Signed', surface: Surface },
  ref,
) {
  const [signed, setSigned] = useState(false);
  const [round, setRound] = useState(0);
  if (Surface === null) throw new Error('SignaturePad: phones need the app’s drawing surface');
  return (
    <SignatureFrame
      ref={ref}
      signed={signed}
      error={error}
      signedStatus={signedStatus}
      onClear={() => {
        if (!signed) return;
        setRound((n) => n + 1);
        setSigned(false);
        onChange(null);
      }}
    >
      <Surface
        key={round}
        onChange={(png) => {
          setSigned(png !== null);
          onChange(png);
        }}
      />
    </SignatureFrame>
  );
});
