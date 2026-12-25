import type { ToastMessage } from '@gymos/ui';

export type FailedSavePlaceName =
  | 'New client'
  | 'goal'
  | 'vitals'
  | 'dietary profile'
  | 'client'
  | 'check-in'
  | 'plan'
  | 'instructions'
  | 'account';

type FailedSaveWords = { failed: ToastMessage; unsure?: ToastMessage; saved: ToastMessage };

type FailedForm = {
  place: { name: FailedSavePlaceName; href: string };
  isRepeatSafe: boolean;
  changeOf?: (variables: unknown) => string;
  isAllSaved?: undefined;
};

type FailedTap = {
  place?: undefined;
  isRepeatSafe: true;
  changeOf?: undefined;
  isAllSaved?: (variables: unknown) => boolean;
};

export type FailedSave = { words: FailedSaveWords; wasOnline?: boolean } & (FailedForm | FailedTap);

export const failedSaveMeta = (failedSave: FailedSave) => ({ failedSave });

const isFailedSave = (value: unknown): value is FailedSave =>
  typeof value === 'object' && value !== null && 'words' in value && 'isRepeatSafe' in value;

export const failedSaveOf = (
  meta: Readonly<Record<string, unknown>> | undefined,
): FailedSave | undefined => (isFailedSave(meta?.failedSave) ? meta.failedSave : undefined);
