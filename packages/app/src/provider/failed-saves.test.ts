import { MutationObserver, onlineManager, QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { failedSaveMeta, type FailedSave } from '../api/failed-save';

type Stay = {
  id: string;
  kind: 'warning' | 'error';
  message: unknown;
  button: { label: string; isBusy: boolean; onPress: () => void };
  onLeave: () => void;
};
const shown = new Map<string, Stay>();
const saved = vi.fn<(words: string) => void>();
vi.mock('@gymos/ui', () => ({
  stayToast: (toast: Stay) => shown.set(toast.id, toast),
  dismissToast: (id: string) => shown.delete(id),
  toast: { success: (words: string) => saved(words) },
}));

const { createFailedSaves } = await import('./failed-saves');

const serverError = () => new ApiError(500, 'INTERNAL', 'Internal Server Error');
const refused = () => new ApiError(409, 'CONFLICT', 'Conflict');

const goal: FailedSave = {
  words: {
    failed: "The goal wasn't saved.",
    unsure: 'The goal may not be saved.',
    saved: 'Goal saved for Sara',
  },
  place: { name: 'goal', href: '/clients/1/goal/new' },
  isRepeatSafe: true,
};
const mark: FailedSave = {
  words: { failed: 'Could not mark as read.', saved: 'Marked as read.' },
  isRepeatSafe: true,
  isAllSaved: (ids) => ids === 'all',
};

const open = vi.fn();
let saves: ReturnType<typeof createFailedSaves>;
let client: QueryClient;
const server = vi.fn<(ids: string) => Promise<void>>();

const hook = (failedSave: FailedSave | undefined) => {
  const observer = new MutationObserver(client, {
    mutationFn: (ids: string) => server(ids),
    networkMode: 'always',
    ...(failedSave === undefined ? {} : { meta: failedSaveMeta(failedSave) }),
  });
  const leave = observer.subscribe(() => undefined);
  const save = (ids: string) => observer.mutate(ids).catch(() => undefined);
  return { save, leave };
};
const only = (): Stay => {
  expect(shown.size).toBe(1);
  const [toast] = shown.values();
  if (toast === undefined) throw new Error('no toast');
  return toast;
};
const settle = () => new Promise((done) => setTimeout(done, 0));

beforeEach(() => {
  shown.clear();
  vi.clearAllMocks();
  server.mockReset();
  saves = createFailedSaves(open);
  client = new QueryClient({ mutationCache: saves.mutationCache });
});
afterEach(() => {
  client.clear();
  onlineManager.setOnline(true);
});

describe('a save from a form', () => {
  it('says nothing while the coach still looks at the form', async () => {
    server.mockRejectedValue(refused());
    await hook(goal).save('a');
    expect(shown.size).toBe(0);
  });

  it('raises the toast once the coach has left, and can be tried again', async () => {
    server.mockRejectedValueOnce(refused());
    const form = hook(goal);
    const answer = form.save('a');
    form.leave();
    await answer;
    expect(only()).toMatchObject({
      kind: 'error',
      message: "The goal wasn't saved.",
      button: { label: 'Try again', isBusy: false },
    });
  });

  it('says "may" and opens the place when nobody knows whether it was saved', async () => {
    server.mockRejectedValueOnce(serverError());
    const form = hook(goal);
    const answer = form.save('a');
    form.leave();
    await answer;
    const toast = only();
    expect(toast).toMatchObject({
      kind: 'warning',
      message: 'The goal may not be saved.',
      button: { label: 'Open goal' },
    });
    toast.button.onPress();
    expect(open).toHaveBeenCalledWith('/clients/1/goal/new');
    expect(shown.size).toBe(0);
  });

  it('opens the place when a repeat could double the data', async () => {
    server.mockRejectedValueOnce(refused());
    const form = hook({ ...goal, isRepeatSafe: false });
    const answer = form.save('a');
    form.leave();
    await answer;
    expect(only().button.label).toBe('Open goal');
  });

  it('is sure when there was no connection from the start', async () => {
    onlineManager.setOnline(false);
    server.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const form = hook(goal);
    const answer = form.save('a');
    form.leave();
    await answer;
    expect(only().kind).toBe('error');
  });

  it('keeps the last values only, and goes when a later save works', async () => {
    server.mockRejectedValueOnce(refused()).mockRejectedValueOnce(refused());
    for (const values of ['a', 'b']) {
      const form = hook(goal);
      const answer = form.save(values);
      form.leave();
      await answer;
    }
    only();
    server.mockResolvedValue(undefined);
    await hook(goal).save('c');
    expect(shown.size).toBe(0);
    expect(saved).not.toHaveBeenCalled();
  });

  it('says nothing when the save had already arrived', async () => {
    server.mockRejectedValueOnce(new ApiError(409, 'ALREADY_SAVED', 'Already saved'));
    const form = hook(goal);
    const answer = form.save('a');
    form.leave();
    await answer;
    expect(shown.size).toBe(0);
  });
});

describe('a save with no form', () => {
  it('raises the toast while the coach is there', async () => {
    server.mockRejectedValueOnce(serverError());
    await hook(mark).save('a');
    expect(only()).toMatchObject({ kind: 'error', message: 'Could not mark as read.' });
  });

  it('gathers many taps in one toast, and tries them all again', async () => {
    server.mockRejectedValue(serverError());
    const inbox = hook(mark);
    await Promise.all(['a', 'b', 'a', 'c'].map((id) => inbox.save(id)));
    server.mockReset();
    server.mockResolvedValue(undefined);
    const toast = only();
    toast.button.onPress();
    expect(only().button).toMatchObject({ label: 'Trying…', isBusy: true });
    await settle();
    expect(server.mock.calls.map(([id]) => id)).toEqual(['b', 'a', 'c']);
    expect(shown.size).toBe(0);
    expect(saved).toHaveBeenCalledExactlyOnceWith('Marked as read.');
  });

  it('offers "Try again" again when it fails twice, for what failed twice', async () => {
    server.mockRejectedValue(serverError());
    const inbox = hook(mark);
    await inbox.save('a');
    await inbox.save('b');
    server.mockImplementation((id) => (id === 'a' ? Promise.resolve() : Promise.reject(refused())));
    only().button.onPress();
    await settle();
    expect(only()).toMatchObject({
      message: 'Could not mark as read.',
      button: { label: 'Try again', isBusy: false },
    });
    server.mockClear();
    only().button.onPress();
    await settle();
    expect(server.mock.calls.map(([id]) => id)).toEqual(['b']);
  });

  it('says nothing was saved when the session ended during "Try again"', async () => {
    server.mockRejectedValueOnce(serverError());
    await hook(mark).save('a');
    server.mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Unauthorized'));
    only().button.onPress();
    await settle();
    expect(shown.size).toBe(0);
    expect(saved).not.toHaveBeenCalled();
  });

  it('forgets what a later save covered while "Try again" was still out', async () => {
    server.mockRejectedValue(serverError());
    const inbox = hook(mark);
    await inbox.save('a');
    await inbox.save('b');
    let answer: () => void = () => undefined;
    server.mockImplementation((id) => {
      if (id === 'a') return Promise.reject(refused());
      return id === 'b' ? new Promise((done) => (answer = done)) : Promise.resolve();
    });
    only().button.onPress();
    await settle();
    await inbox.save('all');
    answer();
    await settle();
    expect(shown.size).toBe(0);
  });

  it('counts two quick presses as one', async () => {
    server.mockRejectedValue(serverError());
    await hook(mark).save('a');
    const { onPress } = only().button;
    onPress();
    onPress();
    await settle();
    expect(saved).not.toHaveBeenCalled();
    expect(server).toHaveBeenCalledTimes(2);
  });

  it('forgets a tap that worked later, and all of them when one save covered all', async () => {
    server.mockRejectedValue(serverError());
    const inbox = hook(mark);
    await inbox.save('a');
    await inbox.save('b');
    server.mockResolvedValue(undefined);
    await inbox.save('a');
    only();
    await inbox.save('all');
    expect(shown.size).toBe(0);
  });

  it('starts a new toast after the coach closed the first', async () => {
    server.mockRejectedValue(serverError());
    const inbox = hook(mark);
    await inbox.save('a');
    const first = only();
    first.onLeave();
    shown.clear();
    await inbox.save('b');
    expect(only().id).not.toBe(first.id);
    server.mockClear();
    only().button.onPress();
    await settle();
    expect(server.mock.calls.map(([id]) => id)).toEqual(['b']);
  });
});

describe('what never raises a toast', () => {
  it('a save that states nothing, and a session that ended', async () => {
    server.mockRejectedValueOnce(serverError());
    await hook(undefined).save('a');
    server.mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Unauthorized'));
    await hook(mark).save('a');
    expect(shown.size).toBe(0);
  });

  it('anything of the coach who signed out', async () => {
    server.mockRejectedValueOnce(serverError());
    const inbox = hook(mark);
    await inbox.save('a');
    let fail: (cause: Error) => void = () => undefined;
    server.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const late = inbox.save('b');
    client.clear();
    saves.clear();
    expect(shown.size).toBe(0);
    fail(serverError());
    await late;
    expect(shown.size).toBe(0);
  });
});
