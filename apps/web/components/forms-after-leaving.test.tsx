// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );
});
vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  useWindowDimensions: () => ({ width: 1440, height: 900, scale: 1, fontScale: 1 }),
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({ useRouter: () => nav, usePathname: () => '/' }));
vi.mock('../../../packages/app/src/features/auth/use-sign-out-sync', () => ({
  useSignOutSync: () => undefined,
}));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { api, ApiError, SESSION_HINT_COOKIE } = await import('@gymos/contracts');
const { GlassDeckSurface } = await import('@gymos/platform');
const { ToastHost } = await import('@gymos/ui');
const { useClientDetail } = await import('../../../packages/app/src/api');
const { useAppRouter } = await import('../../../packages/app/src/features/shell/use-app-router');
const { AppProviders } = await import('../../../packages/app/src/provider');
const { gdDockHeld } = await import('../../../packages/app/src/glass-deck/gd-dock/gd-dock-hold');
const { setSessionPresence } =
  await import('../../../packages/app/src/features/shell/session-presence');
const { GoalForm } = await import('../../../packages/app/src/features/goal-deck/goal-form');
const { VitalsForm } = await import('../../../packages/app/src/features/vitals-form/vitals-form');
const { DietaryForm } =
  await import('../../../packages/app/src/features/dietary-deck/dietary-form');
const { useBirthDate } =
  await import('../../../packages/app/src/features/client-birth-date/use-birth-date');
const { BirthDateConfirm } =
  await import('../../../packages/app/src/features/client-birth-date/birth-date-confirm');

const open = vi.fn();
const GOAL = {
  preset: 'LOSE',
  rate: 'STANDARD',
  startWeightKg: 78,
  targetWeightKg: 68,
  targetKcal: null,
  tdeeEstimate: null,
};
const file = {
  coach: 'coach-1',
  units: { weight: 'kg', length: 'cm', height: 'cm' },
  dob: '1994-03-12',
  goal: GOAL,
  restrictions: [] as object[],
  version: 2,
  vitals: [] as object[],
  plan: null as object | null,
};
const connection = { isLost: false };
const serve = (at: object, name: string, answer: () => object) => {
  const spy = vi.fn((..._sent: unknown[]): Promise<object> =>
    connection.isLost
      ? Promise.reject(new TypeError('Failed to fetch'))
      : Promise.resolve(answer()),
  );
  Reflect.set(at, name, spy);
  return spy;
};
const detailOnFile = () => ({
  client: {
    name: 'Demo Client',
    sex: 'F',
    dob: file.dob,
    heightCm: 165,
    activityLevel: 1.375,
    medicalFlags: null,
  },
  goal: file.goal,
  latestWeightKg: 78,
  dietaryProfile: { version: file.version, restrictions: file.restrictions },
  plans: [],
});
const planCheck = () => ({
  planFlagged: file.plan !== null,
  plan: file.plan,
  conflicts: [],
  ruleConflicts: [],
});
const readDetail = serve(api.clients, 'detail', detailOnFile);
const readDietary = serve(api.dietary, 'get', () => ({
  profile: { version: file.version, restrictions: file.restrictions },
}));
const readPlan = serve(api.dietary, 'preview', planCheck);
const readVitals = serve(api.vitals, 'list', () => ({ items: file.vitals }));
serve(api.me, 'get', () => ({ userId: file.coach, unitPrefs: file.units }));
serve(api, 'publicConfig', () => ({}));
const goalSaved = serve(api.goals, 'saveActive', () => ({}));
const vitalsSaved = serve(api.vitals, 'record', () => ({}));
const dietarySaved = serve(api.dietary, 'put', () => ({ planFlagged: false }));
const dateSaved = serve(api.clients, 'update', () => ({}));

const BirthDatePage = ({ isPlace = true }: { isPlace?: boolean }) => {
  const m = useBirthDate({
    clientId: 'c1',
    onFile: useClientDetail('c1').data?.client.dob ?? null,
    goalHref: null,
    onAdded: () => undefined,
    onGo: () => undefined,
    isPlace,
  });
  return (
    <>
      <button type="button" onClick={() => m.pick('1990-12-20')}>
        {isPlace ? 'Pick' : 'Pick in the goal form'}
      </button>
      <BirthDateConfirm m={m} />
    </>
  );
};

const Providers = ({ children }: { children: ReactNode }) => {
  const router = useAppRouter();
  return (
    <AppProviders
      openPlace={(href) => {
        open(href);
        router.push(href);
      }}
    >
      {children}
    </AppProviders>
  );
};

let root: Root;
let host: HTMLElement;
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const draw = (page: ReactNode) =>
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <Providers>
          <main key="page">{page}</main>
          <ToastHost surface={GlassDeckSurface} />
        </Providers>
      </TamaguiProvider>,
    ),
  );
const show = async (page: ReactNode) => {
  draw(page);
  await pass(1000);
};
const named = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('button,[role=button]')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent) === name,
  );
const press = async (name: string, wait = 100) => {
  const el = named(name);
  if (el === undefined) throw new Error(`no button "${name}"`);
  act(() => el.click());
  await pass(wait);
};
const input = (id: string) => {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLInputElement)) throw new Error(`no field "${id}"`);
  return el;
};
const type = (id: string, text: string) =>
  act(() => {
    const el = input(id);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const toasts = () =>
  [...document.querySelectorAll('[data-testid="gymos-toast"]')].map((card) => card.textContent);
const question = () => document.querySelector('[role=alertdialog]')?.textContent;
const alertWords = () => document.querySelector('.alert')?.textContent;
const signIn = () => {
  document.cookie = `${SESSION_HINT_COOKIE}=1.${Math.floor(Date.now() / 1000) + 3600}; path=/`;
  act(() => setSessionPresence(true));
};
const signOut = async () => {
  act(() => setSessionPresence(false));
  await pass(1000);
};

const goal = {
  name: 'goal',
  page: <GoalForm clientId="c1" direct={false} />,
  sent: goalSaved,
  fill: async () => {
    type('goal-target', '66');
    await pass(10);
  },
  save: 'Save goal',
  isKept: () => input('goal-target').value === '66',
  failed: "The goal wasn't saved.",
  unsure: 'The goal may not be saved.',
  opens: 'Open goal',
  again: 'Try again',
  href: '/clients/c1/goal/new',
};
type Form = typeof goal;
const vitals: Form = {
  name: 'vitals',
  page: <VitalsForm clientId="c1" direct={false} />,
  sent: vitalsSaved,
  fill: async () => {
    type('vitals-weight', '77.4');
    await pass(10);
  },
  save: 'Save vitals',
  isKept: () => input('vitals-weight').value === '77.4',
  failed: "The vitals weren't saved.",
  unsure: 'The vitals may not be saved.',
  opens: 'Open vitals',
  again: 'Open vitals',
  href: '/clients/c1/vitals/new',
};
const dietary: Form = {
  name: 'dietary profile',
  page: <DietaryForm clientId="c1" direct={false} />,
  sent: dietarySaved,
  fill: () => press('Milk'),
  save: 'Save profile',
  isKept: () => named('Milk')?.getAttribute('aria-pressed') === 'true',
  failed: "The dietary profile wasn't saved.",
  unsure: 'The dietary profile may not be saved.',
  opens: 'Open dietary profile',
  again: 'Try again',
  href: '/clients/c1/dietary',
};
const birthDate: Form = {
  name: 'date of birth',
  page: <BirthDatePage />,
  sent: dateSaved,
  fill: () => press('Pick', 1000),
  save: 'Save',
  isKept: () => question()?.includes('Born 20 December 1990') === true,
  failed: "The date of birth wasn't saved.",
  unsure: 'The date of birth may not be saved.',
  opens: 'Open client',
  again: 'Try again',
  href: '/clients/c1',
};
const FORMS = [goal, vitals, dietary, birthDate];

const refused = () => new ApiError(403, 'FORBIDDEN', 'No');
const busy = () => new ApiError(429, 'RATE_LIMITED', 'No');
const broken = () => new ApiError(500, 'INTERNAL', 'No');
const lost = () => new TypeError('Failed to fetch');

const hold = (spy: Form['sent']) => {
  let settle = (_answer: Promise<object>): void => undefined;
  spy.mockImplementationOnce(() => new Promise((resolve) => (settle = resolve)));
  return async (answer: Promise<object>) => {
    settle(answer);
    await pass(500);
  };
};
const sendAndLeave = async (form: Form) => {
  const settle = hold(form.sent);
  await show(form.page);
  await form.fill();
  await press(form.save);
  expect(form.sent).toHaveBeenCalledOnce();
  await show(null);
  return (error: Error) => settle(Promise.reject(error));
};
const sendAndLeaveWhile = async (form: Form, check: Form['sent']) => {
  await show(form.page);
  await form.fill();
  const settle = hold(check);
  await press(form.save);
  await show(null);
  expect(form.sent).not.toHaveBeenCalled();
  return settle;
};

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  Reflect.set(Element.prototype, 'scrollIntoView', () => undefined);
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  Reflect.set(Element.prototype, 'animate', () => ({
    finished: Promise.resolve(),
    cancel: () => undefined,
  }));
  vi.useFakeTimers({ now: new Date(2026, 11, 25, 9) });
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  connection.isLost = false;
  file.coach = 'coach-1';
  file.units = { weight: 'kg', length: 'cm', height: 'cm' };
  file.dob = '1994-03-12';
  file.goal = GOAL;
  file.vitals = [];
  file.plan = null;
  signIn();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await signOut();
  act(() => root.unmount());
  host.remove();
  document.cookie = `${SESSION_HINT_COOKIE}=; max-age=0; path=/`;
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe.each(FORMS)('the $name, when its save fails after the coach has left', (form) => {
  it.each([
    ['the server refused it', refused, form.failed + form.opens],
    ['the server is busy', busy, form.failed + form.again],
    ['the server broke', broken, form.unsure + form.opens],
    ['no answer came', lost, form.unsure + form.opens],
  ])('says so in a toast that stays: %s', async (_why, error, words) => {
    const fail = await sendAndLeave(form);
    await fail(error());
    await pass(60_000);
    expect(toasts()).toEqual([words]);
  });

  it('says so at once with no connection', async () => {
    await show(form.page);
    await form.fill();
    onlineManager.setOnline(false);
    connection.isLost = true;
    act(() => named(form.save)?.click());
    await show(null);
    expect(toasts()).toEqual([form.failed + form.again]);
  });

  it('opens with what was typed, and with its own words', async () => {
    const fail = await sendAndLeave(form);
    await fail(broken());
    await press(form.opens);
    expect(open).toHaveBeenCalledExactlyOnceWith(form.href);
    await show(form.page);
    expect(form.isKept()).toBe(true);
    expect(alertWords() ?? question()).toContain(form.unsure);
  });

  it('has no toast while the coach is still there', async () => {
    form.sent.mockImplementationOnce(() => Promise.reject(refused()));
    await show(form.page);
    await form.fill();
    await press(form.save);
    expect(toasts()).toEqual([]);
    expect(alertWords() ?? question()).toContain(form.failed);
  });

  it('forgets what was typed once it is saved', async () => {
    const settle = hold(form.sent);
    await show(form.page);
    await form.fill();
    await press(form.save);
    await show(null);
    await settle(Promise.resolve({ planFlagged: false }));
    await show(form.page);
    expect(form.isKept()).toBe(false);
  });

  it('forgets what was typed when the coach signs out', async () => {
    const fail = await sendAndLeave(form);
    await fail(broken());
    await signOut();
    expect(toasts()).toEqual([]);
    signIn();
    await show(form.page);
    expect(form.isKept()).toBe(false);
  });

  it('keeps and shows nothing when it fails after another coach has signed in', async () => {
    const fail = await sendAndLeave(form);
    await signOut();
    file.coach = 'coach-2';
    signIn();
    await show(null);
    await fail(broken());
    expect(toasts()).toEqual([]);
    await show(form.page);
    expect(form.isKept()).toBe(false);
    await show(null);
    await signOut();
    file.coach = 'coach-1';
    signIn();
    await show(form.page);
    expect(form.isKept()).toBe(false);
  });
});

it.each(FORMS)('$name: a late answer after sign-out shows nothing', async (form) => {
  const settle = hold(form.sent);
  await show(form.page);
  await form.fill();
  await press(form.save);
  await show(null);
  await signOut();
  file.coach = 'coach-2';
  signIn();
  await show(null);
  await settle(Promise.resolve({ planFlagged: false }));
  expect(toasts()).toEqual([]);
});

it('dietary profile: a late answer after sign-out reads nothing', async () => {
  const settle = hold(dietary.sent);
  await show(dietary.page);
  await dietary.fill();
  await press(dietary.save);
  await show(null);
  await signOut();
  file.coach = 'coach-2';
  signIn();
  await show(null);
  const reads = readDetail.mock.calls.length;
  await settle(Promise.resolve({ planFlagged: true }));
  expect(readDetail).toHaveBeenCalledTimes(reads);
});

it('a sign-out right after the save shows nothing', async () => {
  await show(goal.page);
  await goal.fill();
  await press(goal.save, 200);
  expect(goal.sent).toHaveBeenCalledOnce();
  act(() => setSessionPresence(false));
  await show(null);
  expect(toasts()).toEqual([]);
});

describe('"Open client" while the client page is already open', () => {
  it('shows the date that was typed in the goal form', async () => {
    const both = (isGoalOpen: boolean) => (
      <>
        <BirthDatePage key="page" />
        {isGoalOpen && <BirthDatePage key="goal" isPlace={false} />}
      </>
    );
    const settle = hold(dateSaved);
    await show(both(true));
    await press('Pick in the goal form', 1000);
    await press('Save');
    expect(dateSaved).toHaveBeenCalledOnce();
    await show(both(false));
    await settle(Promise.reject(broken()));
    expect(question()).toBeUndefined();
    await press('Open client', 500);
    expect(question()).toContain('Born 20 December 1990');
    expect(question()).toContain(birthDate.unsure);
  });
});

describe('"Try again" on the toast', () => {
  it.each([goal, dietary, birthDate])(
    'sends the same $name again, says it is saved and reads the client again',
    async (form) => {
      const fail = await sendAndLeave(form);
      await fail(busy());
      await press('Try again', 500);
      expect(form.sent).toHaveBeenCalledTimes(2);
      expect(form.sent.mock.calls[1]).toEqual(form.sent.mock.calls[0]);
      expect(toasts()).toHaveLength(1);
      expect(toasts()[0]).toContain('saved');
      expect(toasts()[0]).not.toContain('Try again');
      const reads = readDetail.mock.calls.length;
      await show(form.page);
      expect(form.isKept()).toBe(false);
      expect(readDetail.mock.calls.length).toBeGreaterThan(reads);
    },
  );

  it('says that the plan needs review when the coach agreed to that', async () => {
    file.plan = { id: 'p', version: 3 };
    readPlan.mockImplementation(() =>
      Promise.resolve({
        ...planCheck(),
        conflicts: [{ foodId: 'l', foodName: 'Lassi', allergen: 'milk' }],
      }),
    );
    const settle = hold(dietary.sent);
    await show(dietary.page);
    await dietary.fill();
    await press(dietary.save, 500);
    await press('Save and hold');
    expect(dietary.sent).toHaveBeenCalledOnce();
    await show(null);
    await settle(Promise.reject(busy()));
    dietary.sent.mockImplementationOnce(() => Promise.resolve({ planFlagged: true }));
    await press('Try again', 500);
    expect(toasts()).toEqual(['Dietary profile saved. Plan v3 now needs review.']);
    readPlan.mockImplementation(() => Promise.resolve(planCheck()));
  });

  it('still works for a goal that the coach left with "Leave"', async () => {
    const settle = hold(goal.sent);
    await show(goal.page);
    await goal.fill();
    await press(goal.save);
    act(() => void gdDockHeld(nav.back));
    await press('Leave', 500);
    await show(null);
    await settle(Promise.reject(busy()));
    expect(toasts()).toEqual([`${goal.failed}Try again`]);
    await press('Try again', 500);
    expect(goal.sent).toHaveBeenCalledTimes(2);
  });

  it('never saves over a goal that a colleague changed since', async () => {
    const fail = await sendAndLeave(goal);
    await fail(busy());
    file.goal = { ...GOAL, preset: 'GAIN', targetWeightKg: 84 };
    await press('Try again', 500);
    expect(goal.sent).toHaveBeenCalledOnce();
    expect(toasts()).toEqual([goal.failed + goal.opens]);
    await show(goal.page);
    expect(goal.isKept()).toBe(true);
    expect(alertWords()).toContain('The details changed since you opened this form.');
  });
});

describe('a second try after a save that got no answer', () => {
  it.each([goal, dietary, birthDate])(
    'still says that the $name may be saved when it is refused after the coach has left',
    async (form) => {
      form.sent.mockImplementationOnce(() => Promise.reject(lost()));
      await show(form.page);
      await form.fill();
      await press(form.save, 500);
      const settle = hold(form.sent);
      await press('Try again');
      expect(form.sent).toHaveBeenCalledTimes(2);
      await show(null);
      await settle(Promise.reject(refused()));
      expect(toasts()).toEqual([
        form === birthDate ? form.failed + form.opens : form.unsure + form.opens,
      ]);
    },
  );
});

describe('a check before the save that ends after the coach has left', () => {
  const leaveDuringSecondCheck = async (form: Form, check: Form['sent']) => {
    form.sent.mockImplementationOnce(() => Promise.reject(lost()));
    await show(form.page);
    await form.fill();
    await press(form.save, 500);
    const settle = hold(check);
    await press('Try again');
    act(() => void gdDockHeld(nav.back));
    await pass(100);
    return settle;
  };
  const dietaryOnFile = () => ({
    profile: { version: file.version, restrictions: file.restrictions },
  });

  it.each([
    ['goal', goal, readDetail, detailOnFile],
    ['dietary profile', dietary, readDietary, dietaryOnFile],
  ])(
    'says that a %s may not be saved when "Leave" stops its second try',
    async (_name, form, check, onFile) => {
      const settle = await leaveDuringSecondCheck(form, check);
      await press('Leave', 500);
      await show(null);
      await settle(Promise.resolve(onFile()));
      expect(form.sent).toHaveBeenCalledOnce();
      expect(toasts()).toEqual([form.unsure + form.opens]);
      await show(form.page);
      expect(form.isKept()).toBe(true);
      expect(alertWords()).toContain(form.unsure);
    },
  );

  it('says it on the form when the coach stays', async () => {
    const settle = await leaveDuringSecondCheck(goal, readDetail);
    await settle(Promise.resolve(detailOnFile()));
    await press('Stay here', 300);
    expect(goal.sent).toHaveBeenCalledOnce();
    expect(alertWords()).toContain(goal.unsure);
  });

  it('says it when a colleague changed the goal before the second try', async () => {
    const settle = await leaveDuringSecondCheck(goal, readDetail);
    await press('Leave', 500);
    await show(null);
    file.goal = { ...GOAL, preset: 'GAIN', targetWeightKg: 84 };
    await settle(Promise.resolve(detailOnFile()));
    expect(toasts()).toEqual([goal.unsure + goal.opens]);
  });

  it('says that a goal may not be saved when the check before its second try fails', async () => {
    goal.sent.mockImplementationOnce(() => Promise.reject(lost()));
    await show(goal.page);
    await goal.fill();
    await press(goal.save, 500);
    const settle = hold(readDetail);
    await press('Try again');
    act(() => void gdDockHeld(nav.back));
    await press('Leave', 500);
    await show(null);
    await settle(Promise.reject(lost()));
    expect(goal.sent).toHaveBeenCalledOnce();
    expect(toasts()).toEqual([goal.unsure + goal.opens]);
    await show(goal.page);
    expect(goal.isKept()).toBe(true);
    expect(alertWords()).toContain(goal.unsure);
  });

  it('says a goal was not saved when a colleague changed it first', async () => {
    const settle = await sendAndLeaveWhile(goal, readDetail);
    file.goal = { ...GOAL, preset: 'GAIN', targetWeightKg: 84 };
    await settle(Promise.resolve(detailOnFile()));
    expect(goal.sent).not.toHaveBeenCalled();
    expect(toasts()).toEqual([goal.failed + goal.opens]);
  });

  it.each([
    ['goal', goal, readDetail],
    ['dietary profile', dietary, readDietary],
    ['date of birth', birthDate, readDetail],
  ])('does not say "may" about a %s that was never sent', async (_name, form, check) => {
    const settle = await sendAndLeaveWhile(form, check);
    await settle(Promise.reject(lost()));
    expect(form.sent).not.toHaveBeenCalled();
    expect(toasts()).toEqual([form.failed + form.opens]);
  });

  it('does not put a plan on hold when nobody could be asked', async () => {
    const settle = await sendAndLeaveWhile(dietary, readDietary);
    file.plan = { id: 'p', version: 3 };
    readPlan.mockImplementationOnce(() =>
      Promise.resolve({ ...planCheck(), conflicts: [{ foodId: 'l', foodName: 'Lassi' }] }),
    );
    await settle(
      Promise.resolve({ profile: { version: file.version, restrictions: file.restrictions } }),
    );
    expect(readPlan).toHaveBeenCalled();
    expect(dietary.sent).not.toHaveBeenCalled();
    expect(toasts()).toEqual([dietary.failed + dietary.opens]);
    await show(dietary.page);
    expect(dietary.isKept()).toBe(true);
  });

  it('says on the client page that another date was saved first', async () => {
    const settle = await sendAndLeaveWhile(birthDate, readDetail);
    file.dob = '1971-01-02';
    await settle(Promise.resolve(detailOnFile()));
    expect(birthDate.sent).not.toHaveBeenCalled();
    expect(toasts()).toEqual([birthDate.failed + birthDate.opens]);
    await show(birthDate.page);
    expect(question()).toBe(
      'Born 20 December 1990, age 36Your date was not saved. Another one was saved first: 2 January 1971, age 55.CancelSave',
    );
    await press('Cancel', 500);
    await show(null);
    await show(birthDate.page);
    expect(question()).toBeUndefined();
  });
});

describe('vitals, where a repeat could add a second reading', () => {
  const timeIn = (body: unknown): string => {
    if (typeof body !== 'object' || body === null || !('recordedAt' in body))
      throw new Error('no time was sent');
    return String(body.recordedAt);
  };
  const ON_FILE = [{ id: 'new', weightKg: 77.4, recordedOn: '2026-12-25' }];

  it('are saved when the reading is in the history after all', async () => {
    const fail = await sendAndLeave(vitals);
    file.vitals = ON_FILE;
    await fail(lost());
    expect(toasts()).toEqual(['Vitals saved for Demo']);
    await show(vitals.page);
    expect(vitals.isKept()).toBe(false);
  });

  it('are looked for in the history before the opened form sends them again', async () => {
    const fail = await sendAndLeave(vitals);
    await fail(lost());
    await show(vitals.page);
    expect(vitals.isKept()).toBe(true);
    file.vitals = ON_FILE;
    await press('Try again', 1000);
    expect(vitals.sent).toHaveBeenCalledOnce();
  });

  it('start empty while the last ones are still being sent, and never hide that those failed', async () => {
    const fail = await sendAndLeave(vitals);
    await show(vitals.page);
    expect(vitals.isKept()).toBe(false);
    type('vitals-weight', '80.1');
    await press('Save vitals', 1000);
    expect(vitals.sent).toHaveBeenCalledTimes(2);
    await show(null);
    await fail(busy());
    expect(toasts()).toContain(vitals.failed + vitals.opens);
  });

  it('say that the first entry failed while the form is open for the second, and keep both', async () => {
    const failFirst = await sendAndLeave(vitals);
    await show(vitals.page);
    type('vitals-weight', '80.1');
    await failFirst(busy());
    expect(toasts()).toEqual([vitals.failed + vitals.opens]);
    expect(input('vitals-weight').value).toBe('80.1');
    expect(alertWords()).toBeUndefined();
    await press('Save vitals', 2000);
    expect(vitals.sent.mock.lastCall).toMatchObject(['c1', { weightKg: 80.1 }]);
    expect(toasts()).toContain(vitals.failed + vitals.opens);
    await show(null);
    await show(vitals.page);
    expect(vitals.isKept()).toBe(true);
  });

  it('say that the first entry failed while the second is on its way too', async () => {
    const failFirst = await sendAndLeave(vitals);
    await show(vitals.page);
    type('vitals-weight', '80.1');
    const settleSecond = hold(vitals.sent);
    await press('Save vitals');
    await failFirst(busy());
    expect(toasts()).toEqual([vitals.failed + vitals.opens]);
    await settleSecond(Promise.resolve({}));
    await pass(2000);
    await show(null);
    await show(vitals.page);
    expect(vitals.isKept()).toBe(true);
  });

  it('may not be saved, and open again, when the look in the history fails after "Leave"', async () => {
    vitals.sent.mockImplementationOnce(() => Promise.reject(lost()));
    await show(vitals.page);
    await vitals.fill();
    await press('Save vitals', 500);
    const settle = hold(readVitals);
    await press('Try again');
    act(() => void gdDockHeld(nav.back));
    await press('Leave', 500);
    await show(null);
    await settle(Promise.reject(lost()));
    expect(vitals.sent).toHaveBeenCalledOnce();
    expect(toasts()).toEqual([vitals.unsure + vitals.opens]);
    await show(vitals.page);
    expect(vitals.isKept()).toBe(true);
    expect(alertWords()).toContain(vitals.unsure);
  });

  it('keep the time of the first press when they are sent again', async () => {
    const fail = await sendAndLeave(vitals);
    const [, first] = vitals.sent.mock.lastCall ?? [];
    await fail(busy());
    vi.setSystemTime(new Date(2026, 11, 25, 9, 20));
    await show(vitals.page);
    vitals.sent.mockImplementationOnce(() => Promise.reject(busy()));
    await press('Try again', 1000);
    const [, second] = vitals.sent.mock.lastCall ?? [];
    expect(second).toEqual({ weightKg: 77.4, recordedAt: timeIn(second) });
    expect(second).toEqual(first);
    expect(timeIn(second)).toMatch(/Z$/);
    const at = new Date(timeIn(second));
    expect([at.getHours(), at.getMinutes()]).toEqual([9, 0]);
    vi.setSystemTime(new Date(2026, 11, 25, 9, 40));
    await press('Try again', 1000);
    expect(vitals.sent.mock.lastCall).toEqual(['c1', second]);
  });

  const pickDay = async (name: string) => {
    const opener = document.querySelector<HTMLElement>('.day button');
    act(() => opener?.click());
    await pass(500);
    const day = [...document.querySelectorAll<HTMLElement>('dialog button')].find((b) =>
      b.getAttribute('aria-label')?.includes(name),
    );
    if (day === undefined) throw new Error(`no day "${name}"`);
    act(() => day.click());
    await pass(500);
  };

  it('keep only the day when it was typed for a day in the past', async () => {
    await show(vitals.page);
    await vitals.fill();
    await pickDay('20 December');
    vitals.sent.mockImplementationOnce(() => Promise.reject(busy()));
    await press('Save vitals', 1000);
    await press('Try again', 1000);
    expect(vitals.sent.mock.calls).toEqual([
      ['c1', { recordedOn: '2026-12-20', weightKg: 77.4 }],
      ['c1', { recordedOn: '2026-12-20', weightKg: 77.4 }],
    ]);
  });

  it('keep the time of the first press on a form that stays open', async () => {
    vitals.sent.mockImplementationOnce(() => Promise.reject(busy()));
    await show(vitals.page);
    await vitals.fill();
    await press('Save vitals', 1000);
    await pass(60_000);
    await press('Try again', 1000);
    expect(vitals.sent).toHaveBeenCalledTimes(2);
    expect(vitals.sent.mock.calls[1]).toEqual(vitals.sent.mock.calls[0]);
  });

  it('do not forget the first try when the second one is refused', async () => {
    vitals.sent.mockImplementationOnce(() => Promise.reject(lost()));
    await show(vitals.page);
    await vitals.fill();
    await press('Save vitals', 1000);
    vitals.sent.mockImplementationOnce(() => Promise.reject(refused()));
    await press('Try again', 1000);
    expect(alertWords()).toContain(vitals.unsure);
    file.vitals = ON_FILE;
    await press('Try again', 1000);
    expect(vitals.sent).toHaveBeenCalledTimes(2);
  });

  it('are another reading once the coach changes only the day', async () => {
    const fail = await sendAndLeave(vitals);
    await fail(lost());
    await show(vitals.page);
    await pickDay('20 December');
    file.vitals = ON_FILE;
    await press('Save vitals', 1000);
    expect(vitals.sent).toHaveBeenCalledOnce();
    expect(alertWords()).toContain('Your first try was saved.');
  });

  it('are the same entry when they are opened again after midnight', async () => {
    const fail = await sendAndLeave(vitals);
    await fail(lost());
    file.vitals = ON_FILE;
    vi.setSystemTime(new Date(2026, 11, 26, 0, 10));
    signIn();
    await show(vitals.page);
    expect(vitals.isKept()).toBe(true);
    await press('Try again', 200);
    expect(vitals.sent).toHaveBeenCalledOnce();
    expect(document.body.textContent).not.toContain('Your first try was saved.');
  });

  const leaveTwoUnsaved = async (second: Error = busy()) => {
    const failFirst = await sendAndLeave(vitals);
    await show(vitals.page);
    type('vitals-weight', '80.1');
    const settleSecond = hold(vitals.sent);
    await press('Save vitals', 1000);
    await show(null);
    await settleSecond(Promise.reject(second));
    await failFirst(busy());
  };
  const saveTheOpened = async () => {
    await press('Try again', 2000);
    await show(null);
    return vitals.sent.mock.lastCall;
  };

  it('keep every unsaved entry with its own time, and open the oldest one first', async () => {
    await leaveTwoUnsaved();
    vi.setSystemTime(new Date(2026, 11, 26, 9));
    signIn();
    await show(vitals.page);
    const [, first] = (await saveTheOpened()) ?? [];
    expect(first).toEqual({ recordedAt: timeIn(first), weightKg: 77.4 });
    await show(vitals.page);
    const [, second] = (await saveTheOpened()) ?? [];
    expect(second).toEqual({ recordedAt: timeIn(second), weightKg: 80.1 });
    expect(Date.parse(timeIn(first))).toBeLessThan(Date.parse(timeIn(second)));
    expect(new Date(timeIn(second)).getDate()).toBe(25);
    await show(vitals.page);
    expect(input('vitals-weight').value).toBe('');
  });

  const openAndSave = async () => {
    await press('Open vitals', 500);
    await show(vitals.page);
    await saveTheOpened();
  };
  const waiting = () => toasts().filter((words) => words.includes(vitals.opens));

  it('say it again for the next entry until none is left', async () => {
    await leaveTwoUnsaved();
    expect(waiting()).toEqual([vitals.failed + vitals.opens]);
    await openAndSave();
    expect(toasts()).toContain('Vitals saved for Demo');
    expect(waiting()).toEqual([vitals.failed + vitals.opens]);
    await openAndSave();
    expect(vitals.sent.mock.lastCall).toMatchObject(['c1', { weightKg: 80.1 }]);
    expect(waiting()).toEqual([]);
  });

  it('say it once when the coach opened the form without the toast', async () => {
    await leaveTwoUnsaved();
    await show(vitals.page);
    await saveTheOpened();
    expect(waiting()).toEqual([vitals.failed + vitals.opens]);
  });

  it('say "may not be saved" again for a next entry that got no answer', async () => {
    await leaveTwoUnsaved(lost());
    await openAndSave();
    expect(waiting()).toEqual([vitals.unsure + vitals.opens]);
  });

  it('name and open the second entry when the coach discards the first', async () => {
    await leaveTwoUnsaved();
    await press('Open vitals', 500);
    await show(vitals.page);
    await press('Cancel', 300);
    await press('Discard', 300);
    await show(null);
    expect(waiting()).toEqual([vitals.failed + vitals.opens]);
    await show(vitals.page);
    expect(input('vitals-weight').value).toBe('80.1');
  });

  it('open the second entry when the first one is in another unit', async () => {
    const failFirst = await sendAndLeave(vitals);
    await failFirst(busy());
    file.units = { weight: 'lb', length: 'in', height: 'in' };
    await pass(31 * 60_000);
    await show(vitals.page);
    expect(input('vitals-weight').value).toBe('');
    type('vitals-weight', '176');
    vitals.sent.mockImplementationOnce(() => Promise.reject(busy()));
    await press('Save vitals', 1000);
    await show(null);
    await show(vitals.page);
    expect(input('vitals-weight').value).toBe('176');
  });

  it('take their own old toast away when they are corrected and sent again', async () => {
    const fail = await sendAndLeave(vitals);
    await fail(busy());
    expect(toasts()).toHaveLength(1);
    await show(vitals.page);
    type('vitals-weight', '77.5');
    const settle = hold(vitals.sent);
    await press('Save vitals', 1000);
    expect(toasts()).toEqual([]);
    await settle(Promise.resolve({}));
    const [, corrected] = vitals.sent.mock.calls[1] ?? [];
    expect(corrected).toEqual({ weightKg: 77.5, recordedAt: timeIn(corrected) });
  });
});

describe('what was typed', () => {
  it('shows the date that a colleague saved after a failed save and "Try again"', async () => {
    const fail = await sendAndLeave(birthDate);
    await fail(busy());
    file.dob = '1971-01-02';
    await press('Try again', 500);
    expect(birthDate.sent).toHaveBeenCalledOnce();
    await press('Open client', 500);
    await show(birthDate.page);
    expect(question()).toContain('Another one was saved first: 2 January 1971, age 55.');
    expect(question()).not.toContain("The server didn't save it.");
  });

  it.each([goal, dietary])(
    'is not sent by the old toast once the coach has discarded it: $name',
    async (form) => {
      const fail = await sendAndLeave(form);
      await fail(busy());
      await show(form.page);
      await press('Cancel', 300);
      await press('Discard', 300);
      await show(null);
      await press('Try again', 500);
      expect(form.sent).toHaveBeenCalledOnce();
      expect(toasts()).toEqual([]);
    },
  );

  it('is not sent by the old toast once the coach has cancelled it: date of birth', async () => {
    const fail = await sendAndLeave(birthDate);
    await fail(busy());
    await show(birthDate.page);
    await press('Cancel', 500);
    await press('Try again', 500);
    expect(birthDate.sent).toHaveBeenCalledOnce();
    expect(toasts()).toEqual([]);
  });

  it('is not sent when the coach presses "Discard" while the goal is still being checked', async () => {
    await show(goal.page);
    await goal.fill();
    const check = hold(readDetail);
    await press(goal.save);
    act(() => void gdDockHeld(nav.back));
    await press('Discard', 500);
    await show(null);
    await check(Promise.resolve(detailOnFile()));
    expect(goal.sent).not.toHaveBeenCalled();
    expect(toasts()).toEqual([]);
  });

  it('does not open a kept date of birth in the goal form', async () => {
    const fail = await sendAndLeave(birthDate);
    await fail(broken());
    await show(<BirthDatePage key="goal" isPlace={false} />);
    expect(question()).toBeUndefined();
  });

  it('does not ask about a date of birth that is on file by now', async () => {
    const fail = await sendAndLeave(birthDate);
    await fail(broken());
    file.dob = '1990-12-20';
    await pass(31 * 60_000);
    signIn();
    await show(birthDate.page);
    expect(question()).toBeUndefined();
  });

  it('is not sent a second time while the coach is asked about leaving: dietary profile', async () => {
    const settle = hold(dietary.sent);
    await show(dietary.page);
    await dietary.fill();
    await press(dietary.save);
    act(() => void gdDockHeld(nav.back));
    await pass(100);
    await settle(Promise.reject(new ApiError(409, 'DIETARY_PROFILE_CHANGED', 'No')));
    expect(dietary.sent).toHaveBeenCalledOnce();
    await press('Keep editing', 300);
    expect(alertWords()).toContain(dietary.failed);
  });

  it('is forgotten when the coach discards it', async () => {
    goal.sent.mockImplementationOnce(() => Promise.reject(refused()));
    await show(goal.page);
    await goal.fill();
    await press(goal.save);
    await press('Cancel', 300);
    await press('Discard', 300);
    await show(null);
    await show(goal.page);
    expect(goal.isKept()).toBe(false);
  });

  it.each([goal, vitals])('is never read in another unit: $name', async (form) => {
    const fail = await sendAndLeave(form);
    await fail(broken());
    file.units = { weight: 'lb', length: 'in', height: 'in' };
    await pass(31 * 60_000);
    await show(form.page);
    expect(document.body.textContent).toContain('lb');
    expect(form.isKept()).toBe(false);
  });
});
