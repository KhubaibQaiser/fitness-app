// @vitest-environment jsdom
import { onlineManager, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, Activity, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACCOUNT_TEST_COACH as COACH,
  stubFinishedAccountAnimations,
} from './account-test-fixtures';
import { useRouteTestModel } from './use-route-test-model';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: () => undefined, replace: () => undefined, back: () => undefined }),
}));
vi.mock('../../../packages/app/src/features/auth/use-sign-out-sync', () => ({
  useSignOutSync: () => undefined,
}));
vi.mock('../../../packages/app/src/features/shell/login-notice', async (original) => ({
  ...(await original<object>()),
  loadLogin: () => undefined,
}));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { api, ApiError, SESSION_HINT_COOKIE } = await import('@gymos/contracts');
const { GlassDeckSurface, ThemeModeProvider } = await import('@gymos/platform');
const { ToastHost } = await import('@gymos/ui');
const { AppProviders } = await import('../../../packages/app/src/provider');
const { setSessionPresence } =
  await import('../../../packages/app/src/features/shell/session-presence');
const { useAccountDeck } =
  await import('../../../packages/app/src/features/account/use-account-deck');
const { useAccountScreen } =
  await import('../../../packages/app/src/features/account/use-account-screen');
const { useAccountPassword } =
  await import('../../../packages/app/src/features/account/use-account-password');
const { AccountPasswordSheet } =
  await import('../../../packages/app/src/features/account/components/account-password-sheet/account-password-sheet');
const { AccountSignOutSheet } =
  await import('../../../packages/app/src/features/account/components/account-sign-out-sheet/account-sign-out-sheet');
const { AccountSecurityWell } =
  await import('../../../packages/app/src/features/account/components/account-security-well/account-security-well');
const { unitFailedSave } =
  await import('../../../packages/app/src/features/account/account-failed-saves');

const CURRENT = 'made-up-current-1';
const NEXT = 'made-up-next-22';

let root: Root;
let client: QueryClient;
let screen: ReturnType<typeof useAccountScreen>;
let password: ReturnType<typeof useAccountPassword>;
let coach = COACH;

const capture = (next: {
  screen: typeof screen;
  password?: typeof password;
  client?: QueryClient;
}) => {
  screen = next.screen;
  if (next.password !== undefined) password = next.password;
  if (next.client !== undefined) client = next.client;
};

const Web = () => {
  const screen = useAccountDeck().m;
  const password = useAccountPassword();
  const client = useQueryClient();
  useRouteTestModel({ screen, password, client }, capture);
  return (
    <>
      <AccountPasswordSheet pw={password} email="coach@demo.example" />
      <AccountSignOutSheet m={screen} />
    </>
  );
};
const Well = () => {
  const screen = useAccountDeck().m;
  const password = useAccountPassword();
  useRouteTestModel({ screen, password }, capture);
  return (
    <>
      <AccountSecurityWell m={screen} pw={password} />
      <AccountSignOutSheet m={screen} />
    </>
  );
};
const Phone = () => {
  const screen = useAccountScreen();
  const client = useQueryClient();
  useRouteTestModel({ screen, client }, capture);
  return null;
};

const me = vi.spyOn(api.me, 'get');
const update = vi.spyOn(api.me, 'update');
const change = vi.spyOn(api, 'changePassword');
const logoutAll = vi.spyOn(api, 'logoutAll');

const pass = (ms = 500) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const run = async (action: () => void) => {
  act(action);
  await pass();
};
const draw = async (mode: 'visible' | 'hidden', Screen: () => ReactNode = Web) => {
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <ThemeModeProvider>
          <AppProviders openPlace={() => undefined}>
            <Activity mode={mode}>
              <Screen />
            </Activity>
            <ToastHost surface={GlassDeckSurface} />
          </AppProviders>
        </ThemeModeProvider>
      </TamaguiProvider>,
    ),
  );
  await pass();
};
const toasts = () =>
  [...document.querySelectorAll('[data-testid="gymos-toast"]')].map((card) => card.textContent);
const press = async (label: string) => {
  const button = [...document.querySelectorAll<HTMLElement>('[data-testid="gymos-toast"] *')].find(
    (el) => el.textContent === label && el.closest('button,[role="button"]') !== null,
  );
  if (button === undefined) throw new Error(`no ${label} button`);
  await run(() => button.click());
};
const held = <T,>() => {
  const waiting: { resolve: (v: T) => void; reject: (e: unknown) => void }[] = [];
  const next = () =>
    new Promise<T>((resolve, reject) => {
      waiting.push({ resolve, reject });
    });
  const settle = async (how: (w: (typeof waiting)[number]) => void) => {
    const first = waiting.shift();
    if (first === undefined) throw new Error('nothing waiting');
    await act(async () => {
      how(first);
      await vi.advanceTimersByTimeAsync(500);
    });
  };
  return {
    next,
    fail: (error: unknown) => settle((w) => w.reject(error)),
    ok: (value: T) => settle((w) => w.resolve(value)),
  };
};
const submitPassword = async () => {
  await run(() => password.show());
  await run(() => {
    password.edit('currentPassword')(CURRENT);
    password.edit('newPassword')(NEXT);
  });
  await run(() => password.submit());
};
const server500 = new ApiError(500, 'INTERNAL', 'x');
const busy = new ApiError(429, 'RATE_LIMITED', 'x');
const refused = new ApiError(422, 'VALIDATION_FAILED', 'x');
const noAnswer = new TypeError('Failed to fetch');
const signOutAndInAsAnother = async () => {
  await run(() => setSessionPresence(false));
  coach = { ...COACH, userId: 'coach-2' };
  await run(() => setSessionPresence(true));
};

let restoreAnimations: (() => void) | undefined;
beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  restoreAnimations = stubFinishedAccountAnimations();
});
afterAll(() => {
  restoreAnimations?.();
  vi.unstubAllGlobals();
});

beforeEach(async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  coach = COACH;
  me.mockReset().mockImplementation(() => Promise.resolve(coach));
  update.mockReset();
  change.mockReset();
  logoutAll.mockReset();
  document.cookie = `${SESSION_HINT_COOKIE}=1.9999999999; path=/`;
  setSessionPresence(true);
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await draw('visible');
});
afterEach(async () => {
  act(() => setSessionPresence(false));
  await pass(1000);
  act(() => root.unmount());
  document.body.innerHTML = '';
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe('the unit choice', () => {
  const UNSURE = 'The unit may not be changed.';
  const FAILED = "The unit wasn't changed.";
  const saved = (unitPrefs: Partial<typeof COACH.unitPrefs>) => ({
    ...COACH,
    unitPrefs: { ...COACH.unitPrefs, ...unitPrefs },
  });
  const pickThenLeave = async (error: unknown) => {
    const answer = held<typeof COACH>();
    update.mockImplementation(answer.next);
    await run(() => screen.choose('weight', 'lb'));
    await draw('hidden');
    await answer.fail(error);
  };

  it.each([
    [refused, FAILED, 'Open account'],
    [server500, UNSURE, 'Open account'],
    [noAnswer, UNSURE, 'Open account'],
    [busy, FAILED, 'Try again'],
  ])('is said after the coach left (%s)', async (error, words, button) => {
    await pickThenLeave(error);
    expect(toasts()).toEqual([expect.stringContaining(words)]);
    expect(toasts()[0]).toContain(button);
  });

  it('says nothing while the coach is on the page', async () => {
    update.mockRejectedValue(server500);
    await run(() => screen.choose('weight', 'lb'));
    expect(screen.errors.weight).toBeDefined();
    expect(toasts()).toEqual([]);
  });

  it('tries again with the other units as they are now', async () => {
    await pickThenLeave(busy);
    act(() => {
      client.setQueryData(['me'], saved({ height: 'ft_in' }));
    });
    update.mockReset().mockResolvedValue(saved({ weight: 'lb', height: 'ft_in' }));
    await press('Try again');
    expect(update.mock.calls[0]?.[0]).toEqual({
      unitPrefs: { weight: 'lb', height: 'ft_in', length: 'cm' },
    });
    expect(toasts()).toEqual([expect.stringContaining('Saved')]);
  });

  it('hears a pick still waiting its turn when the coach left', async () => {
    const answer = held<typeof COACH>();
    update.mockImplementation(answer.next);
    await run(() => screen.choose('weight', 'lb'));
    await run(() => screen.choose('height', 'ft_in'));
    expect(update).toHaveBeenCalledTimes(1);
    await draw('hidden');
    await answer.ok(saved({ weight: 'lb' }));
    await answer.fail(busy);
    expect(toasts()).toEqual([expect.stringContaining(FAILED)]);
  });

  it('shows nothing when it fails after another coach signed in', async () => {
    const answer = held<typeof COACH>();
    update.mockImplementation(answer.next);
    await run(() => screen.choose('weight', 'lb'));
    await run(() => screen.choose('height', 'ft_in'));
    await draw('hidden');
    await signOutAndInAsAnother();
    await draw('visible');
    await draw('hidden');
    await answer.fail(server500);
    expect(toasts()).toEqual([]);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('counts each unit as its own change, whatever value was picked', () => {
    const change = (variables: unknown) => unitFailedSave.changeOf?.(variables);
    expect(change({ unit: 'weight', value: 'lb' })).toBe(change({ unit: 'weight', value: 'kg' }));
    expect(change({ unit: 'weight', value: 'lb' })).not.toBe(
      change({ unit: 'height', value: 'ft_in' }),
    );
    expect(() => change({ unitPrefs: {} })).toThrow('without its unit');
  });

  it('keeps one unit that may be changed when another surely was not', async () => {
    const answer = held<typeof COACH>();
    update.mockImplementation(answer.next);
    await run(() => screen.choose('weight', 'lb'));
    await run(() => screen.choose('height', 'ft_in'));
    await draw('hidden');
    await answer.fail(server500);
    await answer.fail(busy);
    expect(toasts()).toEqual([expect.stringContaining(UNSURE)]);
    expect(toasts()[0]).toContain('Open account');
  });

  it('raises nothing for the phone screen, which states no failed save', async () => {
    await draw('visible', Phone);
    const answer = held<typeof COACH>();
    update.mockImplementation(answer.next);
    await run(() => screen.choose('weight', 'lb'));
    await draw('hidden', Phone);
    await answer.fail(server500);
    expect(toasts()).toEqual([]);
  });
});

describe('the password change', () => {
  const UNSURE = "The password may have changed. If you're signed out, try the new one first.";
  const submitThenLeave = async (error: unknown) => {
    const answer = held<Awaited<ReturnType<typeof api.changePassword>>>();
    change.mockImplementation(answer.next);
    await submitPassword();
    await draw('hidden');
    await answer.fail(error);
  };

  it.each([
    [new ApiError(422, 'WRONG_CURRENT_PASSWORD', 'x'), "The password wasn't changed."],
    [busy, "The password wasn't changed."],
    [server500, UNSURE],
    [noAnswer, UNSURE],
  ])('is said after the coach left (%s)', async (error, words) => {
    await submitThenLeave(error);
    expect(toasts()).toEqual([expect.stringContaining(words)]);
    expect(toasts()[0]).toContain('Open account');
  });

  it('says nothing while the coach is on the page', async () => {
    change.mockRejectedValue(server500);
    await submitPassword();
    expect(password.state.notice).not.toBeNull();
    expect(toasts()).toEqual([]);
  });

  it('leaves no password in the query cache, while it waits and after it fails', async () => {
    const answer = held<Awaited<ReturnType<typeof api.changePassword>>>();
    change.mockImplementation(answer.next);
    await submitPassword();
    const cached = () =>
      JSON.stringify(
        client
          .getMutationCache()
          .getAll()
          .map((m) => [m.state, m.options.meta]),
      );
    expect(client.getMutationCache().getAll()).toHaveLength(1);
    expect(cached()).not.toContain(CURRENT);
    expect(cached()).not.toContain(NEXT);
    await draw('hidden');
    await answer.fail(server500);
    expect(cached()).not.toContain(CURRENT);
    expect(cached()).not.toContain(NEXT);
    expect(change).toHaveBeenCalledWith({ currentPassword: CURRENT, newPassword: NEXT });
  });

  it('shows nothing when it fails after another coach signed in', async () => {
    const answer = held<Awaited<ReturnType<typeof api.changePassword>>>();
    change.mockImplementation(answer.next);
    await submitPassword();
    await draw('hidden');
    await signOutAndInAsAnother();
    await answer.fail(server500);
    expect(toasts()).toEqual([]);
  });
});

describe('sign out everywhere', () => {
  const signOutThenLeave = async () => {
    const answer = held<undefined>();
    logoutAll.mockImplementation(answer.next);
    await run(() => screen.signOutAll());
    await draw('hidden');
    return answer;
  };

  it.each([
    [busy, "The other devices weren't signed out."],
    [server500, 'The other devices may still be signed in.'],
    [noAnswer, 'The other devices may still be signed in.'],
  ])('is said after the coach left (%s)', async (error, words) => {
    const answer = await signOutThenLeave();
    await answer.fail(error);
    expect(toasts()).toEqual([expect.stringContaining(words)]);
    expect(toasts()[0]).toContain('Open account');
  });

  it('says nothing when it works', async () => {
    const answer = await signOutThenLeave();
    await answer.ok(undefined);
    expect(toasts()).toEqual([]);
  });

  it('keeps the line in the sheet and no toast while the coach is there', async () => {
    logoutAll.mockRejectedValue(server500);
    await run(() => screen.signOutAll());
    expect(screen.signOutError).not.toBe('');
    expect(screen.signingOut).toBe(false);
    expect(toasts()).toEqual([]);
  });

  it('shows nothing when it fails after another coach signed in', async () => {
    const answer = await signOutThenLeave();
    await signOutAndInAsAnother();
    await answer.fail(server500);
    expect(toasts()).toEqual([]);
  });
});

describe('a failed request with the coach still on the sheet (shared 9.61)', () => {
  const lines = () =>
    [...document.querySelectorAll('[role="alert"]')]
      .map((el) => el.textContent)
      .filter((line) => line !== '');
  const buttons = () =>
    [...document.querySelectorAll('button')].map((el) => el.textContent).join('|');

  it.each([
    [
      server500,
      "We couldn't confirm the change. It may have been saved, so if you're signed out, try your new password first.",
    ],
    [busy, 'Too many attempts. Try again in a few minutes.'],
    [
      new ApiError(408, 'TIMEOUT', 'x'),
      "We couldn't confirm the change. It may have been saved, so if you're signed out, try your new password first.",
    ],
  ])('says it in the failure line of the password sheet (%s)', async (error, words) => {
    change.mockRejectedValue(error);
    await submitPassword();
    expect(lines()).toEqual([words]);
    expect(buttons()).toContain('Try again');
    expect(buttons()).not.toContain('Change password');
  });

  it('offers no "Try again" to an account with no password', async () => {
    change.mockRejectedValue(new ApiError(409, 'NO_PASSWORD', 'x'));
    await submitPassword();
    expect(buttons()).toContain('Change password');
    expect(buttons()).not.toContain('Try again');
  });

  it('empties the held password once the server has answered', async () => {
    const answer = held<never>();
    change.mockImplementation(answer.next);
    await submitPassword();
    const send = client.getMutationCache().getAll()[0]?.options.mutationFn;
    await answer.fail(server500);
    change.mockClear();
    await expect(Promise.resolve(send?.(undefined, { client, meta: undefined }))).rejects.toThrow(
      'no password to send',
    );
    expect(change).not.toHaveBeenCalled();
  });

  it("keeps the signed-in coach when another coach's change is answered late", async () => {
    const answer = held<Awaited<ReturnType<typeof api.changePassword>>>();
    change.mockImplementation(answer.next);
    await submitPassword();
    await draw('hidden');
    await signOutAndInAsAnother();
    await draw('visible');
    await answer.ok({ me: COACH, expiresIn: 1 });
    expect(client.getQueryData(['me'])).toMatchObject({ userId: 'coach-2' });
  });

  it('says sign out surely failed without a connection, on the sheet', async () => {
    logoutAll.mockRejectedValue(noAnswer);
    onlineManager.setOnline(false);
    await run(() => screen.openSheet());
    await run(() => screen.signOutAll());
    expect(lines()).not.toContain('The other devices may still be signed in.');
    expect(lines().join()).toContain("Couldn't sign out.");
  });

  it('says on the page what the sheet said when nobody knows', async () => {
    await draw('visible', Well);
    logoutAll.mockRejectedValue(server500);
    await run(() => screen.openSheet());
    await run(() => screen.signOutAll());
    await run(() => screen.closeSheet());
    const page = document.querySelector('[role="alert"]');
    expect(page?.textContent).toBe('The other devices may still be signed in.');
    expect(page?.id).toBe('account-security-line');
  });

  it("keeps a wrong current password on the field's own line", async () => {
    change.mockRejectedValue(new ApiError(422, 'WRONG_CURRENT_PASSWORD', 'x'));
    await submitPassword();
    expect(password.state.notice).toBeNull();
    expect(buttons()).toContain('Change password');
  });

  it.each([
    [server500, 'The other devices may still be signed in.'],
    [noAnswer, 'The other devices may still be signed in.'],
    [busy, "Couldn't sign out. Check your connection, then try again."],
  ])('says it in the failure line of the sign-out sheet (%s)', async (error, words) => {
    logoutAll.mockRejectedValue(error);
    await run(() => screen.openSheet());
    await run(() => screen.signOutAll());
    expect(lines()).toEqual([words]);
    expect(buttons()).toContain('Try again');
    expect(buttons()).not.toContain('Sign out everywhere');
  });
});
