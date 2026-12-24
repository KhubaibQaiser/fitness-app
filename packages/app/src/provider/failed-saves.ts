import {
  hashKey,
  MutationCache,
  MutationObserver,
  onlineManager,
  type Mutation,
  type QueryClient,
} from '@tanstack/react-query';
import { ApiError } from '@gymos/contracts';
import { dismissToast, stayToast, toast } from '@gymos/ui';
import { failedSaveOf, type FailedSave } from '../api/failed-save';
import { isAlreadySaved } from '../api/lost-save';
import { mayBeSaved } from '../features/task-form/task-form-unanswered';

type Run = { variables: unknown; hash: string; repeat: () => Promise<unknown> };
type Failure = {
  id: string;
  save: FailedSave;
  isUnsure: boolean;
  isTrying: boolean;
  runs: Run[];
};

const keyOf = ({ place, words }: FailedSave): string => hashKey([place?.href, words.failed]);

const hasSessionEnded = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 401;

const repeatOf =
  (client: QueryClient, mutation: Mutation<unknown, unknown>, variables: unknown) => () => {
    const observer = new MutationObserver(client, mutation.options);
    const answer = observer.mutate(variables);
    observer.reset();
    return answer;
  };

export const createFailedSaves = (open: (href: string) => void) => {
  const running = new Map<number, { wasOnline: boolean; observers: Set<unknown> }>();
  const failures = new Map<string, Failure>();
  let raised = 0;

  const forget = (key: string, failure: Failure) => {
    if (failures.get(key) !== failure) return;
    failures.delete(key);
    dismissToast(failure.id);
  };

  const tryAgain = async (key: string, failure: Failure) => {
    if (failure.isTrying) return;
    const { runs } = failure;
    failure.runs = [];
    failure.isTrying = true;
    show(key, failure);
    const answers = await Promise.allSettled(runs.map((run) => run.repeat()));
    failure.isTrying = false;
    if (failures.get(key) !== failure) return;
    if (failure.runs.length > 0) {
      show(key, failure);
      return;
    }
    forget(key, failure);
    const isSaved = answers.every((a) => a.status === 'fulfilled' || isAlreadySaved(a.reason));
    if (isSaved) toast.success(failure.save.words.saved);
  };

  const show = (key: string, failure: Failure) => {
    const { id, save, isUnsure, isTrying } = failure;
    const { place, words, isRepeatSafe } = save;
    const canRepeat = place === undefined || (isRepeatSafe && !isUnsure);
    stayToast({
      id,
      kind: isUnsure ? 'warning' : 'error',
      message: (isUnsure ? words.unsure : undefined) ?? words.failed,
      button: canRepeat
        ? {
            label: isTrying ? 'Trying…' : 'Try again',
            isBusy: isTrying,
            onPress: () => void tryAgain(key, failure),
          }
        : {
            label: `Open ${place.name}`,
            isBusy: false,
            onPress: () => {
              forget(key, failure);
              open(place.href);
            },
          },
      onLeave: () => {
        if (failures.get(key) === failure) failures.delete(key);
      },
    });
  };

  const mutationCache = new MutationCache({
    onError: (error, variables, _result, mutation, { client }) => {
      const run = running.get(mutation.mutationId);
      const save = failedSaveOf(mutation.meta);
      if (run === undefined || save === undefined) return;
      if (isAlreadySaved(error) || hasSessionEnded(error)) return;
      if (save.place !== undefined && run.observers.size > 0) return;
      const key = keyOf(save);
      const hash = hashKey([variables]);
      const failed = { variables, hash, repeat: repeatOf(client, mutation, variables) };
      const known = failures.get(key);
      const others =
        save.place === undefined ? (known?.runs.filter((r) => r.hash !== hash) ?? []) : [];
      const runs = [...others, failed];
      if (known?.isTrying) {
        known.runs = runs;
        return;
      }
      const failure = {
        id: known?.id ?? `failed-save-${(raised += 1)}`,
        save,
        isUnsure: save.words.unsure !== undefined && mayBeSaved(error, run.wasOnline),
        isTrying: false,
        runs,
      };
      failures.set(key, failure);
      show(key, failure);
    },
    onSuccess: (_data, variables, _result, mutation) => {
      const save = failedSaveOf(mutation.meta);
      if (save === undefined) return;
      const key = keyOf(save);
      const failure = failures.get(key);
      if (failure === undefined) return;
      const isAll = save.place !== undefined || save.isAllSaved?.(variables) === true;
      const hash = hashKey([variables]);
      failure.runs = isAll ? [] : failure.runs.filter((r) => r.hash !== hash);
      if (failure.runs.length === 0 && !failure.isTrying) forget(key, failure);
    },
  });

  mutationCache.subscribe((event) => {
    if (event.mutation === undefined) return;
    const id = event.mutation.mutationId;
    if (event.type === 'added')
      running.set(id, { wasOnline: onlineManager.isOnline(), observers: new Set() });
    else if (event.type === 'observerAdded') running.get(id)?.observers.add(event.observer);
    else if (event.type === 'observerRemoved') running.get(id)?.observers.delete(event.observer);
    else if (event.type === 'removed') running.delete(id);
  });

  return {
    mutationCache,
    clear: () => {
      for (const { id } of failures.values()) dismissToast(id);
      failures.clear();
    },
  };
};
