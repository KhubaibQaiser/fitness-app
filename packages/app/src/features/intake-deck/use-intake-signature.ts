import { useState } from 'react';
import { useSignatureCanvas, type SignatureLook } from '@gymos/ui';
import type { IntakeModel } from './use-intake-screen';

const LOOK: SignatureLook = { inkVar: '--gd-ink', width: 2.2, isSmooth: true };

type SignatureModel = Pick<IntakeModel, 'signPad'> & {
  creation: Pick<IntakeModel['creation'], 'signedStrokes'>;
};

export const useIntakeSignature = (m: SignatureModel) => {
  const [strokes] = useState(m.creation.signedStrokes);
  return useSignatureCanvas((png) => m.signPad(png, strokes), { strokes, look: LOOK });
};
