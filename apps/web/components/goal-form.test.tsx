// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
const api = vi.hoisted(() => ({
  save: vi.fn(),
  refresh: vi.fn(),
  addBirthDate: vi.fn(),
  redraw: vi.fn(),
  client: {},
  goal: null as object | null,
}));
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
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
vi.mock('../../../packages/ui/src/components/toast-host', async (original) => ({
  ...(await original<object>()),
  toast: toasts,
}));
const VITALS = {
  items: [
    { recordedOn: '2026-12-13', recordedAt: '2026-12-13T09:00:00Z', weightKg: 78, waistCm: null },
    { recordedOn: '2026-10-31', recordedAt: '2026-10-31T09:00:00Z', weightKg: 80, waistCm: 86 },
  ],
};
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
    useClientDetail: () =>
      loaded({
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
      }),
    useVitals: () => loaded(VITALS),
    useSaveActiveGoalHeld: () => ({ save: api.save, refresh: api.refresh }),
    useAddBirthDateHeld: () => ({
      add: api.addBirthDate,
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
const input = (id: string) => document.getElementById(`goal-${id}`) as HTMLInputElement;
const type = (id: string, text: string) =>
  act(() => {
    const el = input(id);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const press = (name: string) =>
  act(async () => {
    const el = [...document.querySelectorAll<HTMLElement>('button,[role=button]')].find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent) === name,
    );
    if (el === undefined) throw new Error(`no button "${name}"`);
    el.click();
    await Promise.resolve();
  });
const alertWords = () => document.querySelector('.alert')?.textContent;
const question = () => document.querySelector('[role=alertdialog]');

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({ now: new Date(2026, 11, 23, 9) });
  vi.clearAllMocks();
  api.save.mockResolvedValue({});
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

  it('leaves at once, with no request, when nothing changed', async () => {
    await draw();
    await press('Save goal');
    await pass(300);
    expect(api.save).not.toHaveBeenCalled();
    expect(nav.back).toHaveBeenCalledOnce();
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
    await press('Hold at 78\u00a0kg');
    expect(input('target').value).toBe('78');
    await press('Save goal');
    expect(api.save.mock.calls[0]?.[0]).toMatchObject({ preset: 'MAINTAIN', rate: 'STANDARD' });
  });

  it('swaps the start weight row for a field that has the focus', async () => {
    await draw();
    expect(input('start')).toBeNull();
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
    api.redraw.mockImplementation(() => root.render(tree()));
  });

  it('keeps everything typed, shows the figures and then saves the goal', async () => {
    api.addBirthDate.mockImplementation((dob: string) => Promise.resolve({ dob, added: true }));
    await draw();
    type('target', '66');
    await press('Save goal');
    await choose('10');
    expect(api.addBirthDate).toHaveBeenCalledOnce();
    expect(api.addBirthDate.mock.calls[0]?.[0]).toMatch(/^\d{4}-\d\d-10$/);
    expect(link()).toBeNull();
    expect(alertWords()).toBeUndefined();
    expect(input('target').value).toBe('66');
    expect(document.body.textContent).toContain('kcal a day');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Light');
    await press('Save goal');
    expect(api.save.mock.calls[0]?.[0]).toMatchObject({ targetWeightKg: 66 });
  });

  it('says so when another tab already added one, and uses that one', async () => {
    api.addBirthDate.mockResolvedValue({ dob: '1990-01-02', added: false });
    await draw();
    await choose('10');
    expect(toasts.success).toHaveBeenCalledWith('Date of birth already on file: 2 Jan 1990');
    expect(document.body.textContent).toContain('kcal a day');
  });

  it.each([
    [
      'offline',
      new TypeError('Failed to fetch'),
      "The date of birth wasn't saved. The connection dropped. Choose it again.",
    ],
    [
      'an answer that got lost',
      new TypeError('Failed to fetch'),
      'The date of birth may not be saved. The connection dropped. Choose it again.',
    ],
    [
      'a server error',
      new ApiError(500, 'INTERNAL', 'No'),
      "The date of birth wasn't saved. The server didn't save it. Choose it again.",
    ],
    [
      'a role that may not',
      new ApiError(403, 'FORBIDDEN', 'No'),
      "The date of birth wasn't saved. Your role can't change this client's details.",
    ],
  ])('keeps the link and says why: %s', async (why, error, words) => {
    onlineManager.setOnline(why !== 'offline');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.addBirthDate.mockRejectedValue(error);
    await draw();
    type('target', '66');
    await choose('10');
    expect(document.querySelector('.gd-task .bn')?.textContent).toBe(
      `No date of birth on file${words} Add a date of birth`,
    );
    expect(input('target').value).toBe('66');
    expect(toasts.success).not.toHaveBeenCalled();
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

  it('does not promise the changes are dropped while a save is out, or got no clear answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let answer: (error: Error) => void = () => undefined;
    api.save.mockReturnValue(new Promise((_, reject) => (answer = reject)));
    await draw();
    type('target', '66');
    await press('Save goal');
    await press('Cancel');
    await pass(300);
    expect(question()?.textContent).toContain("The changes to Demo's goal may still be saved.");
    await press('Stay here');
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
