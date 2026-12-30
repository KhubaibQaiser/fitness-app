'use client';

import { createElement } from 'react';
import { SignatureFrame } from './components/signature-frame';
import type { SignaturePadProps } from './signature-pad-types';
import { useSignatureCanvas } from './use-signature-canvas';

/** Web: the kit's canvas inside the pad frame. Phones: `signature-pad.native.tsx`. */
export const SignaturePad = ({
  ref = null,
  onChange,
  error = null,
  signedStatus = 'Signed',
}: SignaturePadProps) => {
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
};
