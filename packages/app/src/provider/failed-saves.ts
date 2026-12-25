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
import { hasFirstTryArrived, isAlreadySaved, NotSentError } from '../api/lost-save';
import { isRefusal, mayBeSaved } from '../features/task-form/task-form-unanswered';

type Save = Mutation<unknown, unknown>;
type Change = string | symbol | undefined;
type Sent = {
  options: Save['options'];
  save: FailedSave;
  wasOnline: boolean;
  senders: Set<Pick<MutationObserver, 'hasListeners'>>;
  isSent: boolean;
  change: Change;
  isOvertaken: boolean;
};
type Run = {
  sentAs: number;
  change: Change;
  isUnsure: boolean;
  isRepeatSafe: boolean;
  isRepeatUseless: boolean;
  repeat: () => Promise<unknown>;
};
type Failure = {
  id: string;
  save: FailedSave;
  isTrying: boolean;
  isSendingAgain: boolean;
  runs: Run[];
  beingRepeated: Run[];
};

const keyOf = ({ place, words }: FailedSave): string => hashKey([place?.href, words.failed]);

const hasSessionEnded = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 401;

const isNoLongerWanted = (error: unknown): boolean =>
  error instanceof NotSentError && !error.isStillWanted;

const changeOf = (save: FailedSave, variables: unknown): Change => {
  if (save.place === undefined) return hashKey([variables]);
  if (save.changeOf === undefined) return undefined;
  try {
    const change: unknown = save.changeOf(variables);
    if (typeof change === 'string') return change;
    throw new TypeError('changeOf gave no text');
  } catch (cause) {
    console.error('[failed-saves.change] failed', { place: save.place.name, cause });
    return Symbol('unknown change');
  }
};

const repeatOf = (client: QueryClient, options: Save['options'], variables: unknown) => () => {
  const observer = new MutationObserver(client, options);
  const answer = observer.mutate(variables);
  observer.reset();
  return answer;
};

export const createFailedSaves = (open: (href: string) => void) => {
  const running = new Map<number, Sent>();
  const failures = new Map<string, Failure>();
  let raised = 0;

  const forget = (key: string, failure: Failure) => {
    if (failures.get(key) !== failure) return;
    failures.delete(key);
    dismissToast(failure.id);
  };

  const tryAgain = async (key: string, failure: Failure) => {
    if (failure.isTrying || failures.get(key) !== failure) return;
    const { runs } = failure;
    failure.isTrying = true;
    show(key, failure);
    failure.runs = [];
    failure.beingRepeated = runs;
    failure.isSendingAgain = true;
    const repeats = runs.map((run) => run.repeat());
    failure.isSendingAgain = false;
    const answers = await Promise.allSettled(repeats);
    const { beingRepeated } = failure;
    failure.isTrying = false;
    failure.beingRepeated = [];
    if (failures.get(key) !== failure) return;
    if (failure.runs.length > 0) {
      show(key, failure);
      return;
    }
    forget(key, failure);
    const isSaved = answers.every(
      (a, i) =>
        a.status === 'fulfilled' ||
        isAlreadySaved(a.reason) ||
        !beingRepeated.some((r) => r === runs[i]),
    );
    if (isSaved) toast.success(failure.save.words.saved);
  };

  const show = (key: string, failure: Failure) => {
    const { id, save, isTrying, runs } = failure;
    const isUnsure = runs.some((r) => r.isUnsure);
    const { place, words } = save;
    const canRepeat =
      place === undefined || (!isUnsure && runs.every((r) => r.isRepeatSafe && !r.isRepeatUseless));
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

  const succeeded = ({ mutationId: sentAs }: Save, variables: unknown) => {
    const sent = running.get(sentAs);
    if (sent === undefined) return;
    const { save } = sent;
    const isAllSaved = save.isAllSaved?.(variables) === true;
    const isCovered = ({ change }: { change: Change }) => isAllSaved || change === sent.change;
    const key = keyOf(save);
    for (const [id, older] of running)
      if (id < sentAs && keyOf(older.save) === key) older.isOvertaken ||= isCovered(older);
    const failure = failures.get(key);
    if (failure === undefined) return;
    failure.runs = failure.runs.filter((r) => r.sentAs > sentAs || !isCovered(r));
    if (failure.runs.length === 0 && !failure.isTrying) forget(key, failure);
  };

  const overtake = (sentAs: number, { save, change }: Sent) => {
    if (save.place === undefined) return;
    const key = keyOf(save);
    for (const [id, older] of running)
      if (id < sentAs && keyOf(older.save) === key) older.isOvertaken ||= older.change === change;
    const old = failures.get(key);
    if (old === undefined || old.isSendingAgain) return;
    const isOther = (r: Run) => r.change !== change;
    const before = old.runs.length;
    old.runs = old.runs.filter(isOther);
    old.beingRepeated = old.beingRepeated.filter(isOther);
    if (old.runs.length + old.beingRepeated.length === 0) forget(key, old);
    else if (!old.isTrying && old.runs.length < before) show(key, old);
  };

  const mutationCache = new MutationCache({
    onError: (error, variables, _result, mutation, { client }) => {
      if (isAlreadySaved(error)) {
        succeeded(mutation, variables);
        return;
      }
      const sentAs = mutation.mutationId;
      const sent = running.get(sentAs);
      if (sent === undefined || sent.isOvertaken || hasSessionEnded(error)) return;
      if (isNoLongerWanted(error)) return;
      const { save } = sent;
      const isForm = save.place !== undefined;
      if (isForm && [...sent.senders].some((o) => o.hasListeners())) return;
      const key = keyOf(save);
      const known = failures.get(key);
      const same = known?.runs.filter((r) => r.change === sent.change) ?? [];
      if (same.some((r) => r.sentAs > sentAs)) return;
      const failure = known ?? {
        id: `failed-save-${(raised += 1)}`,
        save,
        isTrying: false,
        isSendingAgain: false,
        runs: [],
        beingRepeated: [],
      };
      failure.save = save;
      failure.runs = [
        ...failure.runs.filter((r) => !same.includes(r)),
        {
          sentAs,
          change: sent.change,
          isUnsure: save.words.unsure !== undefined && mayBeSaved(error, sent.wasOnline),
          isRepeatUseless: isRefusal(error) || hasFirstTryArrived(error),
          isRepeatSafe: save.isRepeatSafe,
          repeat: repeatOf(client, sent.options, variables),
        },
      ];
      failures.set(key, failure);
      if (!failure.isTrying) show(key, failure);
    },
    onSuccess: (_data, variables, _result, mutation) => succeeded(mutation, variables),
  });

  mutationCache.subscribe((event) => {
    if (event.mutation === undefined) return;
    const { mutation } = event;
    const id = mutation.mutationId;
    if (event.type === 'added') {
      const save = failedSaveOf(mutation.meta);
      if (save === undefined) return;
      running.set(id, {
        options: mutation.options,
        save,
        wasOnline: save.wasOnline ?? onlineManager.isOnline(),
        senders: new Set(),
        isSent: false,
        change: undefined,
        isOvertaken: false,
      });
    } else if (event.type === 'updated' && event.action.type === 'pending') {
      const sent = running.get(id);
      if (sent === undefined || sent.isSent) return;
      sent.isSent = true;
      sent.change = changeOf(sent.save, mutation.state.variables);
      overtake(id, sent);
    } else if (event.type === 'observerAdded') running.get(id)?.senders.add(event.observer);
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
