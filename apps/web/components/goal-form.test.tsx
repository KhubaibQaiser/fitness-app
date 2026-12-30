// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { birthDateHeld } from '../../../packages/app/src/features/client-birth-date/birth-date-save';
import type { goalHeld } from '../../../packages/app/src/features/goal-deck/goal-save';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
const api = vi.hoisted(() => ({
  filed: vi.fn(),
  save: vi.fn(),
  refresh: vi.fn(),
  saveBirthDate: vi.fn(),
  birthDateSavedFirst: vi.fn(),
  rereadBirthDate: vi.fn(),
  redraw: vi.fn(),
  client: {},
  goal: null as object | null,
  detail: {},
}));
const toasts = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
const width = vi.hoisted(() => ({ now: 1440 }));

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  useWindowDimensions: () => ({ width: width.now, height: 900, scale: 1, fontScale: 1 }),
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({ useRouter: () => nav, usePathname: () => '/' }));
vi.mock('../../../packages/ui/src/components/toast/toast-host', async (original) => ({
  ...(await original<object>()),
  toast: toasts,
}));
const VITALS = {
  items: [
    { recordedOn: '2026-12-13', recordedAt: '2026-12-13T09:00:00Z', weightKg: 78, waistCm: null },
    { recordedOn: '2026-10-31', recordedAt: '2026-10-31T09:00:00Z', weightKg: 80, waistCm: 86 },
  ],
};
const onFile = () => ({
  client: {
    name: 'Demo Client',
    sex: 'F',
    dob: '1994-03-12',
    heightCm: 165,
    activityLevel: 1.375,
    medicalFlags: null,
    ...api.client,
  },
  goal: api.goal,
  latestWeightKg: 78,
});
vi.mock('../../../packages/app/src/api', () => {
  const loaded = (data: object) => ({
    data,
    isSuccess: true,
    isError: false,
    isPending: false,
    refetch: vi.fn(),
  });
  return {
    useMe: () => loaded({ unitPrefs: { weight: 'kg', length: 'cm', height: 'cm' } }),
    usePublicConfig: () => loaded({}),
    useClientDetail: () => ({ ...loaded(onFile()), ...api.detail }),
    useVitals: () => loaded(VITALS),
    useSaveActiveGoalHeld: (_id: string, { send }: typeof goalHeld) => ({
      save: (sent: Parameters<typeof send>[1]) => send(api, sent),
      refresh: api.refresh,
    }),
    useSaveBirthDateHeld: (_id: string, { send }: typeof birthDateHeld) => ({
      save: (sent: Parameters<typeof send>[1]) =>
        send(
          {
            save: api.saveBirthDate,
            savedFirst: api.birthDateSavedFirst,
            reread: api.rereadBirthDate,
          },
          sent,
        ),
      refresh: api.refresh,
      show: (dob: string) => {
        api.client = { ...api.client, dob };
        api.redraw();
      },
    }),
  };
});

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { GoalForm } = await import('../../../packages/app/src/features/goal-deck/goal-form');
const { ApiError } = await import('@gymos/contracts');

const GOAL = {
  preset: 'LOSE',
  rate: 'STANDARD',
  startWeightKg: 78,
  targetWeightKg: 68,
  targetKcal: null,
  tdeeEstimate: null,
};

let root: Root;
let host: HTMLElement;

const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const tree = (direct = false) => (
  <TamaguiProvider config={config} defaultTheme="light">
    <button type="button">behind</button>
    <GoalForm clientId="c1" direct={direct} />
  </TamaguiProvider>
);
const draw = async (direct = false) => {
  act(() => root.render(tree(direct)));
  await pass(500);
};
const input = (id: string) => {
  const element = document.getElementById(`goal-${id}`);
  if (!(element instanceof HTMLInputElement)) throw new Error('Expected a goal input: ' + id);
  return element;
};
const type = (id: string, text: string) =>
  act(() => {
    const el = input(id);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const named = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('button,[role=button]')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent) === name,
  );
const press = (name: string) =>
  act(async () => {
    const el = named(name);
    if (el === undefined) throw new Error(`no button "${name}"`);
    el.click();
    await Promise.resolve();
  });
const alertWords = () => document.querySelector('.alert')?.textContent;
const question = () => document.querySelector('[role=alertdialog]');

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ now: new Date(2026, 11, 23, 9) });
  vi.clearAllMocks();
  api.save.mockResolvedValue({});
  api.filed.mockImplementation(() => Promise.resolve(onFile()));
  api.detail = {};
  api.client = {};
  api.goal = GOAL;
  width.now = 1440;
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value: () => ({ finished: Promise.resolve(), cancel: () => undefined }),
  });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterAll(() => vi.unstubAllGlobals());
afterEach(() => {
  onlineManager.setOnline(true);
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('the goal form (S09)', () => {
  it('starts on Activity, with the level on file, and names itself for the goal on file', async () => {
    await draw();
    expect(document.querySelector('[role=dialog] h2')?.textContent).toBe('Edit goal');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Light');
    expect(document.activeElement?.getAttribute('aria-checked')).toBe('true');
    expect(document.body.textContent).toContain('Latest reading, 13 Dec');
    expect(document.body.textContent).toContain('Suggested for this goal.');
  });

  it('does not focus Activity when a ready phone form becomes desktop', async () => {
    width.now = 390;
    await draw();

    width.now = 1440;
    await draw();

    const activity = document.querySelector('[aria-label="Light"]');
    expect(activity).not.toBeNull();
    expect(document.activeElement).not.toBe(activity);
  });

  it('leaves no heading level out on the phone', async () => {
    width.now = 390;
    await draw();
    const levels = [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => Number(h.tagName[1]));
    expect(levels.slice(0, 3)).toEqual([1, 2, 3]);
    expect(levels.every((level, i) => i === 0 || level <= (levels[i - 1] ?? 0) + 1)).toBe(true);
  });

  it('chooses nothing for a new goal and asks for what is missing', async () => {
    api.goal = null;
    await draw();
    expect(document.querySelector('[role=dialog] h2')?.textContent).toBe('Set goal');
    expect(document.body.textContent).toContain('Choose a goal to set its pace.');
    await press('Save goal');
    await pass(10);
    expect(document.querySelector('p[role=alert]')?.textContent).toBe(
      '2 problems. Choose a goal. Enter a target weight between 20 and 400 kg.',
    );
    expect(document.activeElement?.textContent).toBe('Lose fat');
    expect(api.save).not.toHaveBeenCalled();
  });

  it('ties the problem with the goal to the Goal control', async () => {
    api.goal = null;
    await draw();
    const group = () => document.querySelector('[role=group][aria-label="Goal"]');
    expect(group()?.getAttribute('aria-describedby')).toBeNull();
    await press('Save goal');
    await pass(10);
    const id = group()?.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(id)?.textContent).toBe('Choose a goal');
  });

  it('leaves at once, with no request, when nothing changed', async () => {
    await draw();
    await press('Save goal');
    await pass(300);
    expect(api.save).not.toHaveBeenCalled();
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it('warns about a low target as it is typed, and sends none under BMI 16', async () => {
    await draw();
    type('target', '45');
    await pass(10);
    expect(document.body.textContent).toContain('Target weight is in the underweight range');
    type('target', '43.5');
    await press('Save goal');
    await pass(10);
    expect(document.querySelector('p[role=alert]')?.textContent.replaceAll('\u00a0', ' ')).toBe(
      'Enter 43.6 kg or more. Less is dangerously low for this height.',
    );
    expect(document.activeElement).toBe(input('target'));
    expect(api.filed).not.toHaveBeenCalled();
    expect(api.save).not.toHaveBeenCalled();
  });

  it('closes with a low target on file when nothing changed, and refuses it with a change', async () => {
    api.goal = { ...GOAL, targetWeightKg: 40 };
    await draw();
    await press('Aggressive');
    await press('Save goal');
    await pass(300);
    expect(document.querySelector('p[role=alert]')?.textContent).toContain('dangerously low');
    expect(nav.back).not.toHaveBeenCalled();
    await press('Standard');
    await press('Save goal');
    await pass(300);
    expect(api.save).not.toHaveBeenCalled();
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it("says the server's reason when it refuses the target weight", async () => {
    const reason = 'The target weight is dangerously low for this height';
    api.save.mockRejectedValue(new ApiError(422, 'TARGET_WEIGHT_TOO_LOW', reason));
    await draw();
    type('target', '66');
    await press('Save goal');
    await pass(10);
    expect(alertWords()).toContain(`${reason}.`);
    expect(named('Save goal')).toBeDefined();
  });

  it('saves the goal, then says so', async () => {
    await draw();
    type('target', '66');
    await press('Aggressive');
    await press('Save goal');
    expect(api.save).toHaveBeenCalledWith({
      activityLevel: 1.375,
      preset: 'LOSE',
      rate: 'AGGRESSIVE',
      startWeightKg: 78,
      targetWeightKg: 66,
    });
    await pass(900);
    expect(api.refresh).toHaveBeenCalledOnce();
    expect(toasts.success).toHaveBeenCalledWith('Goal saved for Demo', undefined, 4000);
  });

  it('goes back to the standard pace when the goal changes, and offers to hold the weight', async () => {
    api.goal = { ...GOAL, rate: 'AGGRESSIVE', targetWeightKg: null };
    await draw();
    await press('Maintain');
    await press('Hold at 78.0\u00a0kg');
    expect(input('target').value).toBe('78');
    await press('Save goal');
    expect(api.save.mock.calls[0]?.[0]).toMatchObject({ preset: 'MAINTAIN', rate: 'STANDARD' });
  });

  it('does not offer to hold a weight that it would refuse', async () => {
    api.goal = { ...GOAL, startWeightKg: 40, targetWeightKg: null };
    await draw();
    await press('Maintain');
    expect(document.body.textContent).not.toContain('Hold at');
    await press('Change start weight');
    type('start', '43.6');
    await pass(10);
    expect(document.body.textContent).toContain('Hold at 43.6\u00a0kg');
  });

  it('swaps the start weight row for a field that has the focus', async () => {
    await draw();
    expect(document.getElementById('goal-start')).toBeNull();
    await press('Change start weight');
    await pass(10);
    expect(document.activeElement).toBe(input('start'));
    expect(input('start').value).toBe('78');
  });
});

describe('the safety rules', () => {
  it('never saves a goal without a date of birth (O498)', async () => {
    api.client = { dob: null };
    await draw();
    expect(document.body.textContent).toContain('No date of birth on file');
    expect(document.body.textContent).toContain('Needs a date of birth.');
    expect(document.body.textContent).not.toContain('kcal a day');
    type('target', '66');
    await press('Save goal');
    await pass(400);
    expect(alertWords()).toBe(
      "A goal needs a date of birthAdd Demo's date of birth, then set the goal.",
    );
    expect(api.save).not.toHaveBeenCalled();
  });

  it('shows the warnings at 1,000 kcal and still saves them', async () => {
    api.goal = { ...GOAL, targetKcal: 1000, tdeeEstimate: 2049 };
    await draw();
    expect(document.body.textContent).toContain('Below the 1,200 kcal minimum for this client');
    expect(document.body.textContent).toContain('Beyond the recommended Aggressive pace');
    type('target', '66');
    await press('Save goal');
    expect(api.save.mock.calls[0]?.[0]).toMatchObject({ targetKcal: 1000 });
  });

  it('gives the refusal in words and keeps the button as it was', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.save.mockRejectedValue(new ApiError(422, 'NUTRITION_REFUSAL', 'Refused'));
    await draw();
    type('target', '66');
    await press('Save goal');
    await pass(400);
    expect(alertWords()).toBe(
      'Calories cannot support the minimum macrosThe safe calorie target cannot fit minimum protein and fat. Choose a gentler pace.',
    );
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Save goal');
    expect(nav.back).not.toHaveBeenCalled();
  });
});

describe('adding a date of birth from the goal form (O503)', () => {
  const link = () => document.querySelector<HTMLButtonElement>('.gd-task .lnk');
  const choose = async (day: string) => {
    act(() => link()?.click());
    await pass(50);
    const button = [...document.querySelectorAll<HTMLButtonElement>('dialog .days button')].find(
      (b) => b.textContent === day,
    );
    act(() => button?.click());
    await pass(1500);
  };
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function open() {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close() {
      this.open = false;
    };
    api.client = { dob: null };
    api.birthDateSavedFirst.mockResolvedValue(null);
    api.redraw.mockImplementation(() => root.render(tree()));
  });

  it('asks with the age before it saves, keeps everything typed, then shows the figures', async () => {
    api.saveBirthDate.mockImplementation((picked: string) =>
      Promise.resolve({ dob: picked, isPicked: true }),
    );
    await draw();
    type('target', '66');
    await press('Save goal');
    await choose('10');
    expect(question()?.textContent).toContain('Born 10 December 1996, age 30');
    expect(api.saveBirthDate).not.toHaveBeenCalled();
    await press('Save');
    await pass(500);
    expect(api.saveBirthDate).toHaveBeenCalledExactlyOnceWith('1996-12-10');
    expect(question()).toBeNull();
    expect(link()).toBeNull();
    expect(alertWords()).toBeUndefined();
    expect(input('target').value).toBe('66');
    expect(document.body.textContent).toContain('kcal a day');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Light');
    await press('Save goal');
    expect(api.save.mock.calls[0]?.[0]).toMatchObject({ targetWeightKg: 66 });
  });

  it('saves nothing on Cancel', async () => {
    await draw();
    await choose('10');
    act(() => question()?.querySelector<HTMLButtonElement>('.keep')?.click());
    await pass(500);
    expect(api.saveBirthDate).not.toHaveBeenCalled();
    expect(link()).not.toBeNull();
  });

  it('says so when another tab already added one, and keeps that one on Cancel', async () => {
    api.birthDateSavedFirst.mockResolvedValue({ dob: '1990-01-02', isPicked: false });
    await draw();
    await choose('10');
    await press('Save');
    await pass(500);
    expect(toasts.success).not.toHaveBeenCalled();
    expect(question()?.textContent).toContain(
      'Your date was not saved. Another one was saved first: 2 January 1990, age 36.',
    );
    act(() => question()?.querySelector<HTMLButtonElement>('.keep')?.click());
    await pass(500);
    expect(document.body.textContent).toContain('kcal a day');
  });

  const LOST = "The date of birth may not be saved. The save wasn't confirmed.";
  it.each([
    [
      'offline',
      new TypeError('Failed to fetch'),
      "The date of birth wasn't saved. The connection dropped.",
    ],
    ['an answer that got lost', new TypeError('Failed to fetch'), LOST],
    ['a server error', new ApiError(504, 'TIMEOUT', 'No'), LOST],
    [
      'a role that may not',
      new ApiError(403, 'FORBIDDEN', 'No'),
      "The date of birth wasn't saved. Your role can't change this client's details.",
    ],
  ])('keeps the date and says why: %s', async (why, error, words) => {
    onlineManager.setOnline(why !== 'offline');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.saveBirthDate.mockRejectedValue(error);
    api.rereadBirthDate.mockResolvedValue(null);
    await draw();
    type('target', '66');
    await choose('10');
    await press('Save');
    await pass(100);
    expect(question()?.textContent).toBe(`Born 10 December 1996, age 30${words}CancelTry again`);
    expect(api.rereadBirthDate).toHaveBeenCalledTimes(words === LOST ? 1 : 0);
    expect(input('target').value).toBe('66');
    expect(toasts.success).not.toHaveBeenCalled();
  });

  it('counts the date as saved when the client has it after a lost answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.saveBirthDate.mockRejectedValue(new ApiError(502, 'BAD_GATEWAY', 'No'));
    api.rereadBirthDate.mockResolvedValue('1996-12-10');
    await draw();
    await choose('10');
    await press('Save');
    await pass(500);
    expect(toasts.success).toHaveBeenCalledWith('Date of birth saved: 10 Dec 1996');
    expect(question()).toBeNull();
  });
});

describe('a goal worked out with another age', () => {
  it('is saved again with no other change, so the figure on screen is the one on file', async () => {
    api.goal = { ...GOAL, preset: 'MAINTAIN', targetKcal: 1950, tdeeEstimate: 1950 };
    await draw();
    await press('Save goal');
    await pass(900);
    expect(api.save).toHaveBeenCalledOnce();
  });
});

describe('a goal that is not the one the form opened on', () => {
  const lose = async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await draw();
    await press('Aggressive');
    await press('Save goal');
    await pass(400);
    expect(alertWords()).toContain('The goal may not be saved.');
    expect(api.refresh).toHaveBeenCalledOnce();
  };

  const timedOut = () => new DOMException('The operation timed out.', 'TimeoutError');
  const cancelIsOff = () =>
    [...document.querySelectorAll('[role=button]')]
      .find((b) => b.textContent === 'Cancel')
      ?.getAttribute('aria-disabled') === 'true';

  it.each([true, false])(
    'is not known after the time limit of a save, and Cancel works again (online: %s)',
    async (online) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      onlineManager.setOnline(online);
      let over = (_error: unknown): void => undefined;
      api.save.mockImplementationOnce(() => new Promise((_answer, reject) => (over = reject)));
      await draw();
      await press('Aggressive');
      await press('Save goal');
      await pass(400);
      expect(cancelIsOff()).toBe(true);
      over(timedOut());
      await pass(400);
      onlineManager.setOnline(true);
      expect(alertWords()).toContain('The goal may not be saved.');
      expect(cancelIsOff()).toBe(false);
    },
  );

  it('unlocks Cancel after the time limit of a read, and still knows an earlier lost save', async () => {
    await lose();
    let over = (_error: unknown): void => undefined;
    api.filed.mockImplementationOnce(() => new Promise((_answer, reject) => (over = reject)));
    await press('Try again');
    await pass(400);
    expect(cancelIsOff()).toBe(true);
    over(timedOut());
    await pass(400);
    expect(alertWords()).toContain('The goal may not be saved.');
    expect(cancelIsOff()).toBe(false);
    expect(api.save).toHaveBeenCalledOnce();
  });

  it.each([401, 403, 404, 408, 409, 429])(
    'may still be saved when the try after a lost answer gets a %i',
    async (status) => {
      await lose();
      api.save.mockRejectedValueOnce(new ApiError(status, 'X', 'x'));
      await press('Try again');
      await pass(400);
      expect(api.save).toHaveBeenCalledTimes(2);
      expect(alertWords()).toContain('The goal may not be saved.');
    },
  );

  it('may still be saved when the check before the next try is refused', async () => {
    await lose();
    api.filed.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'No'));
    await press('Try again');
    await pass(400);
    expect(api.save).toHaveBeenCalledOnce();
    expect(alertWords()).toContain('The goal may not be saved.');
  });

  it('may still be saved when the next try asks for the client profile', async () => {
    await lose();
    api.save.mockRejectedValueOnce(new ApiError(422, 'CLIENT_PROFILE_INCOMPLETE', 'x'));
    await press('Try again');
    await pass(400);
    expect(alertWords()).toBe(
      'The goal may not be saved.Complete the client profile first (height and activity).',
    );
  });

  it('sends the old values again when the coach puts them back after a lost answer', async () => {
    await lose();
    api.goal = { ...GOAL, rate: 'AGGRESSIVE' };
    await press('Standard');
    await press('Save goal');
    await pass(900);
    expect(api.save).toHaveBeenCalledTimes(2);
    expect(api.save.mock.calls[1]?.[0]).toMatchObject({ rate: 'STANDARD' });
    expect(toasts.success).toHaveBeenCalledOnce();
  });

  it.each(['67.25', '67.0', '067'])(
    'knows its own lost save again when the target was typed as %s',
    async (typed) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      api.save.mockRejectedValueOnce(new ApiError(502, 'BAD_GATEWAY', 'No'));
      await draw();
      type('target', typed);
      await press('Save goal');
      await pass(400);
      api.goal = { ...GOAL, targetWeightKg: Number(typed) };
      await press('Try again');
      await pass(900);
      expect(api.save).toHaveBeenCalledTimes(2);
      expect(toasts.success).toHaveBeenCalledOnce();
    },
  );

  it('knows the first of two lost saves again', async () => {
    await lose();
    api.save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await press('Gentle');
    await press('Save goal');
    await pass(400);
    api.goal = { ...GOAL, rate: 'AGGRESSIVE' };
    await press('Try again');
    await pass(900);
    expect(api.save).toHaveBeenCalledTimes(3);
    expect(toasts.success).toHaveBeenCalledOnce();
  });

  it('shows a target from another tab that differs by less than the field can show', async () => {
    api.goal = { ...GOAL, targetWeightKg: 67.25 };
    await draw();
    await press('Aggressive');
    api.goal = { ...GOAL, targetWeightKg: 67.3 };
    await press('Save goal');
    await pass(400);
    expect(api.save).not.toHaveBeenCalled();
    expect(alertWords()).toContain('The details changed since you opened this form.');
  });

  it('still asks before leaving when the old values are back after a lost answer', async () => {
    await lose();
    await press('Standard');
    await press('Cancel');
    await pass(300);
    expect(question()?.textContent).toContain("The changes to Demo's goal may still be saved.");
  });

  it('keeps the lost try in mind when the second one is refused', async () => {
    await lose();
    api.save.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'No'));
    await press('Try again');
    await pass(400);
    expect(alertWords()).toContain('The goal may not be saved.');
    await press('Standard');
    await press('Save goal');
    await pass(900);
    expect(api.save).toHaveBeenCalledTimes(3);
  });

  it('shows a goal saved in another tab before it saves over it', async () => {
    await draw();
    type('target', '66');
    api.goal = { ...GOAL, preset: 'GAIN', targetWeightKg: 84 };
    api.client = { activityLevel: 1.725 };
    await press('Save goal');
    await pass(400);
    expect(api.save).not.toHaveBeenCalled();
    expect(alertWords()).toBe(
      'The details changed since you opened this form.The form shows the newest ones, with your changes on top. Check them, then save again.',
    );
    expect(input('target').value).toBe('66');
    await press('Save goal');
    expect(api.save.mock.calls[0]?.[0]).toMatchObject({
      preset: 'GAIN',
      activityLevel: 1.725,
      targetWeightKg: 66,
    });
  });

  it('sends nothing when the newest goal cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.filed.mockRejectedValue(new TypeError('Failed to fetch'));
    await draw();
    type('target', '66');
    await press('Save goal');
    await pass(400);
    expect(alertWords()).toContain("The goal wasn't saved.The connection dropped.");
    expect(api.save).not.toHaveBeenCalled();
  });
});

describe('when the client did not load at first', () => {
  it('keeps the focus in the page after "Try again"', async () => {
    width.now = 390;
    api.detail = { data: undefined, isSuccess: false, isError: true };
    await draw();
    act(() =>
      [...document.querySelectorAll<HTMLElement>('[role=button]')]
        .find((b) => b.textContent === 'Try again')
        ?.focus(),
    );
    expect(document.activeElement?.textContent).toBe('Try again');
    await press('Try again');
    api.detail = { data: undefined, isSuccess: false, isPending: true };
    await draw();
    api.detail = {};
    await draw();
    expect(document.activeElement?.getAttribute('role')).toBe('region');
  });
});

describe('leaving the goal form', () => {
  it('asks first when something changed', async () => {
    await draw();
    type('target', '66');
    await press('Cancel');
    await pass(300);
    expect(question()?.textContent).toContain("The changes to Demo's goal will not be saved.");
  });

  it('locks every way out while it saves, and promises nothing after no clear answer (O532)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let answer: (error: Error) => void = () => undefined;
    api.save.mockReturnValue(new Promise((_, reject) => (answer = reject)));
    await draw();
    type('target', '66');
    await press('Save goal');
    for (const name of ['Cancel', 'Close']) {
      expect(named(name)?.getAttribute('aria-disabled')).toBe('true');
      await press(name);
    }
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      document.querySelector<HTMLElement>('.scrim')?.click();
    });
    await pass(300);
    expect(question()).toBeNull();
    expect(nav.back).not.toHaveBeenCalled();
    await act(async () => {
      answer(new TypeError('Failed to fetch'));
      await Promise.resolve();
    });
    await pass(400);
    expect(alertWords()).toBe(
      "The goal may not be saved.The save wasn't confirmed. Everything you entered is still here.",
    );
    await press('Cancel');
    await pass(300);
    expect(question()?.textContent).toContain('may still be saved.');
  });
});
