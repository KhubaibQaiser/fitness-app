'use client';

import { GdConfirmDialog } from '../../glass-deck/gd-confirm-dialog/gd-confirm-dialog';
import type { BirthDate } from './use-birth-date';

export const BirthDateConfirm = ({ m }: { m: BirthDate }) => {
  const { question } = m;
  if (question === null) return null;
  const again = m.failure === null ? question.go : 'Try again';
  return (
    <GdConfirmDialog
      calm
      open={m.asking}
      title={question.title}
      line={question.line}
      failure={m.failure}
      keepLabel={question.keep}
      dropLabel={m.saving ? 'Saving…' : again}
      keepOff={m.saving}
      onKeep={m.close}
      onDrop={m.go}
    />
  );
};
