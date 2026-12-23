import { useSignatureCanvas, type SignatureLook } from '@gymos/ui';
import type { IntakeModel } from './use-intake-screen';

const LOOK: SignatureLook = { inkVar: '--gd-ink', width: 2.2, isSmooth: true };

export const useIntakeSignature = (m: IntakeModel) =>
  useSignatureCanvas(m.signPad, { strokes: m.creation.strokes.current, look: LOOK });
