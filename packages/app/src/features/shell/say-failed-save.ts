import { MutationObserver, useQueryClient } from '@tanstack/react-query';
import { failedSaveMeta, type FailedSave } from '../../api/failed-save';

export const useSayFailedSave = () => {
  const queryClient = useQueryClient();
  return (failedSave: FailedSave, sent: unknown, error: unknown): void => {
    const observer = new MutationObserver<never, unknown, unknown>(queryClient, {
      mutationFn: (): Promise<never> => {
        throw error;
      },
      networkMode: 'always',
      meta: failedSaveMeta(failedSave),
    });
    void Promise.allSettled([observer.mutate(sent)]);
    observer.reset();
  };
};
