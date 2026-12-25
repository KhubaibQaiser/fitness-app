import { MutationObserver, onlineManager, QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { failedSaveMeta, type FailedSave } from '../api/failed-save';
import { NotSentError } from '../api/lost-save';

type Stay = {
  id: string;
  kind: 'warning' | 'error';
  message: unknown;
  button: { label: string; isBusy: boolean; onPress: () => void };
  onLeave: () => void;
};
const shown = new Map<string, Stay>();
const saved = vi.fn<(words: string) => void>();
const drawn = vi.fn<() => void>();
vi.mock('@gymos/ui', () => ({
  stayToast: (toast: Stay) => {
    drawn();
    shown.set(toast.id, toast);
  },
  dismissToast: (id: string) => shown.delete(id),
  toast: { success: (words: string) => saved(words) },
}));

const { createFailedSaves } = await import('./failed-saves');

const serverError = () => new ApiError(500, 'INTERNAL', 'Internal Server Error');
const refused = () => new ApiError(409, 'CONFLICT', 'Conflict');
const busy = () => new ApiError(429, 'RATE_LIMITED', 'Too many requests');

const goal: FailedSave = {
  words: {
    failed: "The goal wasn't saved.",
    unsure: 'The goal may not be saved.',
    saved: 'Goal saved for Sara',
  },
  place: { name: 'goal', href: '/clients/1/goal/new' },
  isRepeatSafe: true,
};
const otherGoal: FailedSave = {
  words: { ...goal.words, saved: 'Goal saved for Omar' },
  place: { name: 'goal', href: '/clients/2/goal/new' },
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

const hook = (failedSave: FailedSave | undefined, onMutate?: () => unknown) => {
  const observer = new MutationObserver(client, {
    mutationFn: (ids: string) => server(ids),
    networkMode: 'always',
    ...(onMutate === undefined ? {} : { onMutate }),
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
const held = () => {
  let fail: (cause: Error) => void = () => undefined;
  let work: () => void = () => undefined;
  server.mockReturnValueOnce(
    new Promise((done, reject) => {
      fail = reject;
      work = done;
    }),
  );
  return { fail: (cause: Error) => fail(cause), work: () => work() };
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
    server.mockRejectedValueOnce(busy());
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
    server.mockRejectedValueOnce(busy());
    const form = hook({ ...goal, isRepeatSafe: false });
    const answer = form.save('a');
    form.leave();
    await answer;
    expect(only().button.label).toBe('Open goal');
  });

  it.each([400, 403, 404, 409, 422])(
    'opens the place after the server refused the values (%i), because a repeat gets the same answer',
    async (status) => {
      server.mockRejectedValueOnce(new ApiError(status, 'REFUSED', 'Refused'));
      const form = hook(goal);
      const answer = form.save('a');
      form.leave();
      await answer;
      const toast = only();
      expect(toast).toMatchObject({
        kind: 'error',
        message: "The goal wasn't saved.",
        button: { label: 'Open goal', isBusy: false },
      });
      toast.button.onPress();
      expect(open).toHaveBeenCalledExactlyOnceWith('/clients/1/goal/new');
      expect(server).toHaveBeenCalledTimes(1);
      expect(shown.size).toBe(0);
    },
  );

  it.each([409, 422])(
    'opens the place when the key of the request was used before (%i), also without words for "may"',
    async (status) => {
      server.mockRejectedValueOnce(new ApiError(status, 'IDEMPOTENCY_CONFLICT', 'Key used'));
      const form = hook({ ...goal, words: { failed: 'Not saved.', saved: 'Saved' } });
      const answer = form.save('a');
      form.leave();
      await answer;
      expect(only()).toMatchObject({
        message: 'Not saved.',
        button: { label: 'Open goal', isBusy: false },
      });
    },
  );

  it('opens the account page for a save that must not be repeated from a toast', async () => {
    server.mockRejectedValueOnce(busy());
    const form = hook({
      words: { failed: "The password wasn't changed.", saved: 'Password changed' },
      place: { name: 'account', href: '/settings' },
      isRepeatSafe: false,
    });
    const answer = form.save('a');
    form.leave();
    await answer;
    const toast = only();
    expect(toast.button.label).toBe('Open account');
    toast.button.onPress();
    expect(open).toHaveBeenCalledExactlyOnceWith('/settings');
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

describe('"Try again" on a save from a form', () => {
  const failLeft = async (values = 'a') => {
    server.mockRejectedValueOnce(busy());
    const form = hook(goal);
    const answer = form.save(values);
    form.leave();
    await answer;
  };

  it('turns amber and opens the place when nobody knows whether the repeat was saved', async () => {
    await failLeft();
    server.mockRejectedValueOnce(serverError());
    only().button.onPress();
    await settle();
    expect(only()).toMatchObject({
      kind: 'warning',
      message: 'The goal may not be saved.',
      button: { label: 'Open goal', isBusy: false },
    });
  });

  it('opens the place when the server refuses the repeat', async () => {
    await failLeft();
    server.mockRejectedValueOnce(refused());
    only().button.onPress();
    await settle();
    expect(only()).toMatchObject({
      kind: 'error',
      button: { label: 'Open goal', isBusy: false },
    });
  });

  it('says nothing about a repeat that fails after a newer save worked', async () => {
    await failLeft();
    const repeat = held();
    only().button.onPress();
    await settle();
    server.mockResolvedValueOnce(undefined);
    await hook(goal).save('b');
    repeat.fail(refused());
    await settle();
    expect(shown.size).toBe(0);
    expect(saved).not.toHaveBeenCalled();
  });
});

describe('a newer save of the same form while an old toast shows', () => {
  const failLeft = async (failedSave: FailedSave, values: string) => {
    server.mockRejectedValueOnce(busy());
    const form = hook(failedSave);
    const answer = form.save(values);
    form.leave();
    await answer;
  };
  const labels = () => [...shown.values()].map(({ button }) => button.label);

  it('takes the old toast away as soon as the newer one is sent', async () => {
    await failLeft(goal, 'old');
    only();
    const newer = held();
    const answer = hook(goal).save('new');
    expect(shown.size).toBe(0);
    newer.work();
    await answer;
    expect(shown.size).toBe(0);
  });

  it('never sends the old values again when the newer one fails on the open form', async () => {
    await failLeft(goal, 'old');
    const { onPress } = only().button;
    server.mockRejectedValueOnce(refused());
    await hook(goal).save('new');
    expect(shown.size).toBe(0);
    server.mockClear();
    onPress();
    await settle();
    expect(server).not.toHaveBeenCalled();
    expect(saved).not.toHaveBeenCalled();
  });

  it('takes the old toast away while its "Try again" is still out, and lets the newer one decide', async () => {
    await failLeft(goal, 'old');
    const [repeat, newer] = [held(), held()];
    only().button.onPress();
    await settle();
    expect(labels()).toEqual(['Trying…']);
    const form = hook(goal);
    const answer = form.save('new');
    expect(shown.size).toBe(0);
    form.leave();
    repeat.work();
    await settle();
    expect(shown.size).toBe(0);
    expect(saved).not.toHaveBeenCalled();
    newer.fail(busy());
    await answer;
    server.mockClear();
    server.mockResolvedValueOnce(undefined);
    only().button.onPress();
    await settle();
    expect(server.mock.calls.map(([values]) => values)).toEqual(['new']);
    expect(saved).toHaveBeenCalledExactlyOnceWith('Goal saved for Sara');
  });

  it("leaves another client's toast alone", async () => {
    await failLeft(goal, 'sara');
    await failLeft(otherGoal, 'omar');
    expect(shown.size).toBe(2);
    const newer = held();
    const answer = hook(goal).save('sara, newer');
    only();
    newer.work();
    await answer;
    server.mockClear();
    server.mockResolvedValueOnce(undefined);
    only().button.onPress();
    await settle();
    expect(server.mock.calls.map(([values]) => values)).toEqual(['omar']);
    expect(saved).toHaveBeenCalledExactlyOnceWith('Goal saved for Omar');
  });

  it('says nothing when the coach signs out while the repeat and the newer one are out', async () => {
    await failLeft(goal, 'old');
    const [repeat, newer] = [held(), held()];
    only().button.onPress();
    await settle();
    const form = hook(goal);
    const answer = form.save('new');
    form.leave();
    expect(shown.size).toBe(0);
    client.clear();
    saves.clear();
    repeat.work();
    newer.fail(busy());
    await answer;
    await settle();
    expect(shown.size).toBe(0);
    expect(saved).not.toHaveBeenCalled();
  });
});

describe('independent changes that share one place and one sentence', () => {
  const plan: FailedSave = {
    words: {
      failed: "The change to the plan wasn't saved.",
      unsure: 'The change to the plan may not be saved.',
      saved: 'Saved',
    },
    place: { name: 'plan', href: '/clients/1/plan' },
    isRepeatSafe: false,
    changeOf: (change) => String(change).split(' ')[0] ?? '',
  };
  const unit: FailedSave = {
    words: { failed: "The unit wasn't changed.", saved: 'Unit changed' },
    place: { name: 'account', href: '/settings' },
    isRepeatSafe: true,
    changeOf: (change) => String(change).split(' ')[0] ?? '',
  };
  const sendAndLeave = (failedSave: FailedSave, change: string) => {
    const page = hook(failedSave);
    const answer = page.save(change);
    page.leave();
    return answer;
  };

  it('says that the first failed although a later, different one worked', async () => {
    const rice = held();
    const first = sendAndLeave(plan, 'rice 80');
    await settle();
    server.mockResolvedValueOnce(undefined);
    await sendAndLeave(plan, 'eggs 2');
    rice.fail(busy());
    await first;
    expect(only()).toMatchObject({
      message: "The change to the plan wasn't saved.",
      button: { label: 'Open plan' },
    });
  });

  it('keeps the toast while a different change is sent, and drops it for the same one', async () => {
    server.mockRejectedValueOnce(busy());
    await sendAndLeave(plan, 'rice 80');
    server.mockResolvedValueOnce(undefined);
    await hook(plan).save('eggs 2');
    only();
    expect(drawn).toHaveBeenCalledTimes(1);
    const newer = held();
    const answer = hook(plan).save('rice 90');
    expect(shown.size).toBe(0);
    newer.work();
    await answer;
  });

  it('says "may" as long as one of them is unsure', async () => {
    server.mockRejectedValueOnce(serverError()).mockRejectedValueOnce(busy());
    await sendAndLeave(plan, 'rice 80');
    await sendAndLeave(plan, 'eggs 2');
    expect(only()).toMatchObject({
      kind: 'warning',
      message: 'The change to the plan may not be saved.',
    });
  });

  it('tries again only the last choice of each', async () => {
    server.mockRejectedValueOnce(busy()).mockRejectedValueOnce(busy());
    await sendAndLeave(unit, 'weight lb');
    await sendAndLeave(unit, 'height in');
    server.mockRejectedValueOnce(busy());
    await sendAndLeave(unit, 'weight kg');
    server.mockReset();
    server.mockResolvedValue(undefined);
    only().button.onPress();
    await settle();
    expect(server.mock.calls.map(([change]) => change)).toEqual(['height in', 'weight kg']);
    expect(shown.size).toBe(0);
  });
});

describe('one page that sends several changes', () => {
  const plan: FailedSave = {
    words: { failed: "The change to the plan wasn't saved.", saved: 'Saved' },
    place: { name: 'plan', href: '/clients/1/plan' },
    isRepeatSafe: false,
    changeOf: (change) => String(change),
  };

  it('raises no toast for the first while the page is open and a second one is out', async () => {
    const [rice, eggs] = [held(), held()];
    const page = hook(plan);
    const first = page.save('rice');
    await settle();
    const second = page.save('eggs');
    rice.fail(busy());
    await first;
    expect(shown.size).toBe(0);
    eggs.work();
    await second;
  });

  it('raises the toast for the first once the page is left, although a second one was sent', async () => {
    const [rice, eggs] = [held(), held()];
    const page = hook(plan);
    const first = page.save('rice');
    await settle();
    const second = page.save('eggs');
    page.leave();
    rice.fail(busy());
    await first;
    only();
    eggs.work();
    await second;
  });

  it('raises the toast for a save that the page sends after it was left', async () => {
    const page = hook(plan);
    page.leave();
    server.mockRejectedValueOnce(busy());
    await page.save('rice');
    only();
  });
});

describe('two hooks that share one place and one sentence', () => {
  const words = {
    failed: "The change to the plan wasn't saved.",
    unsure: 'The change to the plan may not be saved.',
    saved: 'Saved',
  };
  const place = { name: 'plan', href: '/clients/1/plan' } as const;
  const ownChange = (kind: string) => (sent: unknown) => {
    const text = String(sent);
    if (!text.startsWith(kind)) throw new Error(`not a change of ${kind}`);
    return text;
  };
  const amount: FailedSave = { words, place, isRepeatSafe: true, changeOf: ownChange('amount') };
  const meal: FailedSave = { words, place, isRepeatSafe: true, changeOf: ownChange('meal') };
  const sendAndLeave = (failedSave: FailedSave, change: string) => {
    const page = hook(failedSave);
    const answer = page.save(change);
    page.leave();
    return answer;
  };
  const sent = () => server.mock.calls.map(([change]) => change);

  it('asks each hook only about its own save, after the first one failed', async () => {
    server.mockRejectedValueOnce(busy()).mockResolvedValueOnce(undefined);
    await sendAndLeave(amount, 'amount rice');
    await sendAndLeave(meal, 'meal lunch');
    expect(sent()).toEqual(['amount rice', 'meal lunch']);
    only();
  });

  it('asks each hook only about its own save, while the first one is out', async () => {
    const rice = held();
    const first = sendAndLeave(amount, 'amount rice');
    await settle();
    server.mockResolvedValueOnce(undefined);
    await sendAndLeave(meal, 'meal lunch');
    expect(sent()).toEqual(['amount rice', 'meal lunch']);
    rice.fail(busy());
    await first;
    only();
  });

  it('does not let a save that names no change silence one that does', async () => {
    const whole: FailedSave = { words, place, isRepeatSafe: true };
    const eggs = held();
    const early = sendAndLeave(amount, 'amount eggs');
    await settle();
    server.mockRejectedValueOnce(busy()).mockResolvedValueOnce(undefined);
    await sendAndLeave(amount, 'amount rice');
    await sendAndLeave(whole, 'draft');
    only();
    eggs.fail(busy());
    await early;
    server.mockRejectedValueOnce(busy());
    await sendAndLeave(whole, 'draft');
    server.mockReset();
    server.mockResolvedValue(undefined);
    only().button.onPress();
    await settle();
    expect(sent()).toEqual(['amount rice', 'amount eggs', 'draft']);
  });

  it('opens the place when one of the failed changes must not be repeated', async () => {
    server.mockRejectedValueOnce(busy()).mockRejectedValueOnce(busy());
    await sendAndLeave({ ...amount, isRepeatSafe: false }, 'amount egg');
    await sendAndLeave(meal, 'meal lunch');
    server.mockClear();
    const { button } = only();
    expect(button.label).toBe('Open plan');
    button.onPress();
    await settle();
    expect(server).not.toHaveBeenCalled();
  });

  it('opens the place when the server refused one of them and another can be repeated', async () => {
    server.mockRejectedValueOnce(refused()).mockRejectedValueOnce(busy());
    await sendAndLeave(amount, 'amount rice');
    await sendAndLeave(meal, 'meal lunch');
    expect(only().button.label).toBe('Open plan');
  });

  it('turns "may" into "wasn\'t" when a newer save replaces the only unsure one', async () => {
    server.mockRejectedValueOnce(serverError()).mockRejectedValueOnce(busy());
    await sendAndLeave(amount, 'amount rice');
    await sendAndLeave(meal, 'meal lunch');
    expect(only().message).toBe(words.unsure);
    const newer = held();
    const answer = hook(amount).save('amount rice');
    expect(only()).toMatchObject({ kind: 'error', message: words.failed });
    newer.work();
    await answer;
  });

  it('keeps "Trying…" when a newer save replaces a change that failed meanwhile', async () => {
    server.mockRejectedValueOnce(busy());
    await sendAndLeave(amount, 'amount rice');
    const repeat = held();
    only().button.onPress();
    await settle();
    server.mockRejectedValueOnce(busy()).mockRejectedValueOnce(refused());
    await sendAndLeave(meal, 'meal lunch');
    await sendAndLeave(meal, 'meal dinner');
    server.mockResolvedValueOnce(undefined);
    await sendAndLeave(meal, 'meal lunch');
    expect(only().button).toMatchObject({ label: 'Trying…', isBusy: true });
    repeat.work();
    await settle();
    expect(only().button).toMatchObject({ label: 'Open plan', isBusy: false });
  });

  it('closes the toast when the last failed change is replaced after a "Try again"', async () => {
    server.mockRejectedValueOnce(busy()).mockRejectedValueOnce(busy());
    await sendAndLeave(amount, 'amount rice');
    await sendAndLeave(meal, 'meal lunch');
    server.mockResolvedValueOnce(undefined).mockRejectedValueOnce(busy());
    only().button.onPress();
    await settle();
    only();
    const newer = held();
    const answer = hook(meal).save('meal lunch');
    expect(shown.size).toBe(0);
    newer.work();
    await answer;
  });
});

describe('a save that cannot say which change it is', () => {
  const broken = (changeOf: () => string): FailedSave => ({
    words: { failed: "The change to the plan wasn't saved.", saved: 'Saved' },
    place: { name: 'plan', href: '/clients/1/plan' },
    isRepeatSafe: true,
    changeOf,
  });
  const isText = (value: unknown): value is string => value !== null;

  it.each([
    [
      'throws',
      () => {
        throw new Error('no item');
      },
    ],
    [
      'gives no text',
      () => {
        const entry: unknown = undefined;
        if (!isText(entry)) throw new Error('not reached');
        return entry;
      },
    ],
  ])('is sent and said on its own, and logs the fault, when changeOf %s', async (_, changeOf) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const page = hook(broken(changeOf));
    server.mockRejectedValueOnce(busy()).mockResolvedValueOnce(undefined);
    const first = page.save('rice');
    page.leave();
    await first;
    await hook(broken(changeOf)).save('eggs');
    expect(server.mock.calls.map(([change]) => change)).toEqual(['rice', 'eggs']);
    only();
    expect(logged).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledWith(
      '[failed-saves.change] failed',
      expect.objectContaining({ place: 'plan' }),
    );
    logged.mockRestore();
  });
});

describe('a save that changes the screen before it is sent', () => {
  const early = () => ({ before: 'old' });
  const failLeft = async (values: string) => {
    server.mockRejectedValueOnce(busy());
    const form = hook(goal, early);
    const answer = form.save(values);
    form.leave();
    await answer;
  };

  it('keeps its toast during "Try again", and says that the repeat worked', async () => {
    await failLeft('a');
    const repeat = held();
    only().button.onPress();
    await settle();
    expect(only().button.label).toBe('Trying…');
    repeat.work();
    await settle();
    expect(shown.size).toBe(0);
    expect(saved).toHaveBeenCalledExactlyOnceWith('Goal saved for Sara');
  });

  it('does not take the toast of a newer failure away when it is late itself', async () => {
    let ready: () => void = () => undefined;
    const slow = hook(goal, () => new Promise((done) => (ready = () => done({ before: 'old' }))));
    const older = slow.save('a');
    slow.leave();
    server.mockRejectedValueOnce(busy());
    const form = hook(goal);
    const newer = form.save('b');
    form.leave();
    await newer;
    only();
    server.mockResolvedValueOnce(undefined);
    ready();
    await older;
    only();
  });
});

describe('"Try again" while the coach sends another change', () => {
  const unit: FailedSave = {
    words: { failed: "The unit wasn't changed.", saved: 'Unit changed' },
    place: { name: 'account', href: '/settings' },
    isRepeatSafe: true,
    changeOf: (change) => String(change).split(' ')[0] ?? '',
  };
  const failLeft = async (change: string) => {
    server.mockRejectedValueOnce(busy());
    const page = hook(unit);
    const answer = page.save(change);
    page.leave();
    await answer;
  };

  it('keeps the toast for a different change, and says when the repeat worked', async () => {
    await failLeft('weight lb');
    const repeat = held();
    only().button.onPress();
    await settle();
    server.mockResolvedValueOnce(undefined);
    await hook(unit).save('height in');
    expect(only().button).toMatchObject({ label: 'Trying…', isBusy: true });
    repeat.work();
    await settle();
    expect(shown.size).toBe(0);
    expect(saved).toHaveBeenCalledExactlyOnceWith('Unit changed');
  });

  it('keeps one toast when the repeat fails after a different change worked', async () => {
    await failLeft('weight lb');
    const { id } = only();
    const repeat = held();
    only().button.onPress();
    await settle();
    server.mockResolvedValueOnce(undefined);
    await hook(unit).save('height in');
    repeat.fail(busy());
    await settle();
    expect(only()).toMatchObject({ id, button: { label: 'Try again', isBusy: false } });
  });

  it('lets a newer choice decide for its own change, and the repeats for the others', async () => {
    await failLeft('weight lb');
    await failLeft('height in');
    const [weight, height] = [held(), held()];
    only().button.onPress();
    await settle();
    server.mockResolvedValueOnce(undefined);
    await hook(unit).save('weight kg');
    expect(only().button.label).toBe('Trying…');
    weight.fail(busy());
    height.work();
    await settle();
    expect(shown.size).toBe(0);
    expect(saved).toHaveBeenCalledExactlyOnceWith('Unit changed');
  });
});

describe('saves that each add something new', () => {
  const note: FailedSave = {
    words: {
      failed: "The note wasn't saved.",
      unsure: 'The note may not be saved.',
      saved: 'Note saved',
    },
    place: { name: 'client', href: '/clients/1' },
    isRepeatSafe: false,
    changeOf: (entry) => String(entry).split(':')[0] ?? '',
  };
  const sendAndLeave = (entry: string) => {
    const sheet = hook(note);
    const answer = sheet.save(entry);
    sheet.leave();
    return answer;
  };

  it('says that the first note was lost although a second one was saved', async () => {
    const slow = held();
    const first = sendAndLeave('1: slept badly');
    await settle();
    server.mockResolvedValueOnce(undefined);
    await sendAndLeave('2: knee is better');
    slow.fail(serverError());
    await first;
    expect(only()).toMatchObject({
      kind: 'warning',
      message: 'The note may not be saved.',
      button: { label: 'Open client' },
    });
  });

  it('keeps the toast of the first note while a second one is sent and saved', async () => {
    server.mockRejectedValueOnce(refused());
    await sendAndLeave('1: slept badly');
    server.mockResolvedValueOnce(undefined);
    await sendAndLeave('2: knee is better');
    expect(only().message).toBe("The note wasn't saved.");
  });

  it('lets the corrected text of the same note take its toast away', async () => {
    server.mockRejectedValueOnce(refused());
    await sendAndLeave('1: slept badly');
    server.mockResolvedValueOnce(undefined);
    await sendAndLeave('1: slept badly, 5 hours');
    expect(shown.size).toBe(0);
  });
});

describe('a save that was stopped before it was sent', () => {
  const stop = async (isStillWanted: boolean) => {
    server.mockRejectedValueOnce(new NotSentError('Not sent', isStillWanted));
    const form = hook(goal);
    const answer = form.save('a');
    form.leave();
    await answer;
  };

  it('surely failed, and opens the place', async () => {
    await stop(true);
    expect(only()).toMatchObject({ kind: 'error', button: { label: 'Open goal' } });
  });

  it('says nothing when the coach no longer wants it', async () => {
    await stop(false);
    expect(shown.size).toBe(0);
  });
});

describe('two saves of one action that answer out of order', () => {
  const sendAndLeave = (values: string) => {
    const form = hook(goal);
    const answer = form.save(values);
    form.leave();
    return answer;
  };

  it('says nothing when the older one fails after the newer one worked', async () => {
    const older = held();
    const first = sendAndLeave('a');
    await settle();
    server.mockResolvedValueOnce(undefined);
    await sendAndLeave('b');
    older.fail(refused());
    await first;
    expect(shown.size).toBe(0);
  });

  it('keeps the newer failure when the older one works after it', async () => {
    const older = held();
    const first = sendAndLeave('a');
    await settle();
    server.mockRejectedValueOnce(refused());
    await sendAndLeave('b');
    older.work();
    await first;
    expect(only().message).toBe("The goal wasn't saved.");
  });

  it('repeats the values sent last, not those that failed last', async () => {
    const older = held();
    const first = sendAndLeave('a');
    await settle();
    server.mockRejectedValueOnce(busy());
    await sendAndLeave('b');
    older.fail(busy());
    await first;
    server.mockClear();
    server.mockResolvedValueOnce(undefined);
    only().button.onPress();
    await settle();
    expect(server.mock.calls.map(([values]) => values)).toEqual(['b']);
  });

  it('says nothing about the older one while the newer one is out, and lets the newer one decide', async () => {
    const [older, newer] = [held(), held()];
    const first = sendAndLeave('a');
    await settle();
    const second = sendAndLeave('b');
    await settle();
    older.fail(busy());
    await first;
    expect(shown.size).toBe(0);
    newer.fail(busy());
    await second;
    server.mockClear();
    server.mockResolvedValueOnce(undefined);
    only().button.onPress();
    await settle();
    expect(server.mock.calls.map(([values]) => values)).toEqual(['b']);
  });

  it('says nothing about the older one after the form itself said that the newer one failed', async () => {
    const older = held();
    const first = sendAndLeave('a');
    await settle();
    server.mockRejectedValueOnce(refused());
    await hook(goal).save('b');
    older.fail(refused());
    await first;
    expect(shown.size).toBe(0);
  });

  it('takes the toast away when a later save turns out to be saved already', async () => {
    server.mockRejectedValueOnce(refused());
    await sendAndLeave('a');
    only();
    server.mockRejectedValueOnce(new ApiError(409, 'ALREADY_SAVED', 'Already saved'));
    await hook(goal).save('a');
    expect(shown.size).toBe(0);
  });

  it('for taps, forgets only the tap that worked later, or all of them after "all"', async () => {
    const inbox = hook(mark);
    const [a, b, c] = [held(), held(), held()];
    const answers = ['a', 'b', 'c'].map((id) => inbox.save(id));
    await settle();
    server.mockResolvedValueOnce(undefined);
    await inbox.save('a');
    a.fail(serverError());
    await settle();
    expect(shown.size).toBe(0);
    b.fail(serverError());
    await settle();
    only();
    server.mockResolvedValueOnce(undefined);
    await inbox.save('all');
    c.fail(serverError());
    await Promise.all(answers);
    expect(shown.size).toBe(0);
  });
});

describe('a screen that is drawn again while its save is out', () => {
  it('says and repeats what the coach sent, not what the screen holds now', async () => {
    const now = vi.fn<(ids: string) => Promise<void>>().mockResolvedValue(undefined);
    const form = new MutationObserver(client, {
      mutationFn: (ids: string) => server(ids),
      networkMode: 'always',
      meta: failedSaveMeta(goal),
    });
    const leave = form.subscribe(() => undefined);
    const save = held();
    const answer = form.mutate('a').catch(() => undefined);
    await settle();
    form.setOptions({
      mutationFn: now,
      networkMode: 'always',
      meta: failedSaveMeta({
        words: { failed: "Omar's goal wasn't saved.", saved: 'Goal saved for Omar' },
        place: { name: 'goal', href: '/clients/2/goal/new' },
        isRepeatSafe: true,
      }),
    });
    leave();
    save.fail(busy());
    await answer;
    expect(only().message).toBe("The goal wasn't saved.");
    server.mockResolvedValueOnce(undefined);
    only().button.onPress();
    await settle();
    expect(now).not.toHaveBeenCalled();
    expect(server).toHaveBeenCalledTimes(2);
    expect(saved).toHaveBeenCalledExactlyOnceWith('Goal saved for Sara');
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

  it('and the next coach\'s "Try again" never sends what the first one left', async () => {
    server.mockRejectedValueOnce(serverError());
    await hook(mark).save('first coach');
    client.clear();
    saves.clear();
    server.mockRejectedValueOnce(serverError());
    await hook(mark).save('second coach');
    server.mockClear();
    server.mockResolvedValueOnce(undefined);
    only().button.onPress();
    await settle();
    expect(server.mock.calls.map(([ids]) => ids)).toEqual(['second coach']);
  });
});
