import { ApiError } from '@gymos/contracts';
import { toast } from '@gymos/ui';
import type { FailedSave } from '../../api/failed-save';
import { isAlreadySaved } from '../../api/lost-save';
import { mayBeSaved } from '../task-form/task-form-unanswered';

export const sayFailedSave = ({ words }: FailedSave, error: unknown, wasOnline: boolean): void => {
  if (isAlreadySaved(error) || (error instanceof ApiError && error.status === 401)) return;
  if (words.unsure !== undefined && mayBeSaved(error, wasOnline)) toast.warning(words.unsure);
  else toast.error(words.failed);
};
