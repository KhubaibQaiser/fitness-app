import type { FailedSave } from '../../api/failed-save';

export const intakePdfFailedSave = (clientId: string): FailedSave => ({
  words: { failed: "Couldn't prepare the PDF.", saved: 'The intake PDF is ready.' },
  place: { name: 'client', href: `/clients/${clientId}` },
  isRepeatSafe: true,
});
