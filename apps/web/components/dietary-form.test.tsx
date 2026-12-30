// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Restriction } from '@gymos/contracts';
import type { dietaryHeld } from '../../../packages/app/src/features/dietary-deck/dietary-save';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
const api = vi.hoisted(() => ({
  filed: vi.fn<() => Promise<Restriction[]>>(),
  preview: vi.fn(),
  save: vi.fn<(list: Restriction[], version: number) => Promise<{ planFlagged: boolean }>>(),
  heldPlan: vi.fn(),
  refresh: vi.fn(),
  version: 2,
  profile: null as object | null,
  drift: undefined as object | undefined,
}));
const toasts = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));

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
  useWindowDimensions: () => ({ width: 1440, height: 900, scale: 1, fontScale: 1 }),
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({ useRouter: () => nav, usePathname: () => '/' }));
vi.mock('../../../packages/ui/src/components/toast/toast-host', async (original) => ({
  ...(await original<object>()),
  toast: toasts,
}));
vi.mock('../../../packages/app/src/api', () => ({
  useClientDetail: () => ({
    data: {
      client: { name: 'Demo Client' },
      dietaryProfile: api.profile,
      plans: [{ id: 'p', version: 3, status: 'PUBLISHED' }],
    },
    isError: false,
    refetch: vi.fn(),
  }),
  useDietaryPreview: (_id: string, list: object | null) => ({
    data: list === null ? undefined : api.drift,
  }),
  useFoods: () => ({
    data: { items: [{ id: 'f1', name: 'Daal' }] },
    isError: false,
    isPending: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useMe: () => ({ data: undefined }),
  usePutDietaryHeld: (_id: string, { send }: typeof dietaryHeld) => ({
    save: (sent: Parameters<typeof send>[1]) =>
      send(
        {
          filed: async () => {
            const profile = { version: api.version, restrictions: await api.filed() };
            api.profile = profile;
            return profile;
          },
          preview: api.preview,
          save: ({ restrictions, version }) => api.save(restrictions, version),
        },
        sent,
      ),
    heldPlan: api.heldPlan,
    refresh: api.refresh,
  }),
}));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { DietaryForm } =
  await import('../../../packages/app/src/features/dietary-deck/dietary-form');
const { gdDockHeld } = await import('../../../packages/app/src/glass-deck/gd-dock/gd-dock-hold');
const { ApiError } = await import('@gymos/contracts');

const PEANUT: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' };
const MILK: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:milk' };
const FISH: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:fish' };
const OKRA: Restriction = { type: 'DISLIKE', code: 'food:okra' };
const CLEAR = {
  planFlagged: false,
  plan: { id: 'p', version: 3 },
  conflicts: [],
  ruleConflicts: [],
};
const FLAGGED = {
  planFlagged: true,
  plan: { id: 'p', version: 3 },
  conflicts: [
    {
      itemId: 'i',
      foodId: 'l',
      foodName: 'Lassi',
      day: 1,
      mealIndex: 1,
      allergen: 'allergen:milk',
    },
  ],
  ruleConflicts: [],
};

let root: Root;
let host: HTMLElement;

const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const draw = async () => {
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <button type="button">behind</button>
        <DietaryForm clientId="c1" direct={false} />
      </TamaguiProvider>,
    ),
  );
  await pass(500);
};
const button = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('button,[role=button]')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent) === name,
  );
const press = async (name: string) => {
  act(() => {
    const el = button(name);
    if (el === undefined) throw new Error(`no button "${name}"`);
    el.click();
  });
  await pass(10);
};
const alertWords = () => document.querySelector('.alert')?.textContent;
const question = () => document.querySelector('[role=alertdialog]')?.textContent;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ now: new Date(2026, 11, 23, 9) });
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  api.profile = { version: 2, restrictions: [PEANUT, OKRA] };
  api.version = 2;
  api.drift = CLEAR;
  api.filed.mockResolvedValue([PEANUT, OKRA]);
  api.preview.mockResolvedValue(CLEAR);
  api.save.mockResolvedValue({ planFlagged: false });
  api.heldPlan.mockResolvedValue({ id: 'p', version: 3 });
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
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('the dietary form (S09)', () => {
  it('shows what is on file, and leaves with no request when nothing changed', async () => {
    await draw();
    expect(button('Peanut')?.getAttribute('aria-pressed')).toBe('true');
    expect(button('Milk')?.getAttribute('aria-pressed')).toBe('false');
    expect(document.body.textContent).toContain('1 severe allergy · kept out of every plan');
    await press('Save profile');
    await pass(300);
    expect(nav.back).toHaveBeenCalledOnce();
    expect(api.preview).not.toHaveBeenCalled();
    expect(api.save).not.toHaveBeenCalled();
  });

  it('scrolls a grown warning into view only once the panel has grown around it', async () => {
    const shown = vi.fn();
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: shown,
    });
    const size = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        return new DOMRect(0, 0, 300, this.matches('.ban') ? this.childElementCount * 80 : 0);
      });
    await draw();
    api.drift = FLAGGED;
    await press('Milk');
    await pass(300);
    expect(document.querySelector('.ban')?.childElementCount).toBe(1);
    await pass(900);
    expect(shown).not.toHaveBeenCalled();
    await pass(100);
    expect(shown).toHaveBeenCalledOnce();
    size.mockRestore();
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });

  it('adds an allergy to the newest list, and keeps every other restriction', async () => {
    const egg: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:egg' };
    api.filed.mockResolvedValue([PEANUT, OKRA, egg]);
    await draw();
    await press('Milk');
    await press('Save profile');
    expect(api.save).toHaveBeenCalledExactlyOnceWith([PEANUT, OKRA, egg, MILK], 2);
    await pass(1000);
    expect(toasts.success.mock.calls[0]?.[0]).toBe('Dietary profile saved');
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it('asks before it holds a published plan, and saves only on "Save and hold"', async () => {
    api.drift = FLAGGED;
    api.preview.mockResolvedValue(FLAGGED);
    api.save.mockResolvedValue({ planFlagged: true });
    await draw();
    await press('Milk');
    await pass(300);
    expect(document.querySelector('.bn')?.textContent).toContain(
      'Saving puts plan v3 into Needs reviewLassi has milk.',
    );
    await press('Save profile');
    expect(question()).toContain('Hold plan v3 for review?');
    expect(api.save).not.toHaveBeenCalled();
    await press('Keep editing');
    await pass(300);
    expect(button('Milk')?.getAttribute('aria-pressed')).toBe('true');
    expect(api.save).not.toHaveBeenCalled();
    await press('Save profile');
    await press('Save and hold');
    expect(api.save).toHaveBeenCalledExactlyOnceWith([PEANUT, OKRA, MILK], 2);
    await pass(1000);
    expect(toasts.success.mock.calls[0]?.[0]).toBe(
      'Dietary profile saved. Plan v3 now needs review.',
    );
  });

  it('asks before it holds the plan for a food rule, and names the food (O518)', async () => {
    const [lassi] = FLAGGED.conflicts;
    const ruled = {
      ...FLAGGED,
      conflicts: [],
      ruleConflicts: [
        { ...lassi, foodId: 'c', foodName: 'Chicken breast', allergen: undefined, rule: 'vegan' },
      ],
    };
    api.drift = ruled;
    api.preview.mockResolvedValue(ruled);
    api.save.mockResolvedValue({ planFlagged: true });
    await draw();
    await press('Vegan');
    await pass(300);
    expect(document.querySelector('.bn')?.textContent).toContain(
      "Chicken breast isn't marked as vegan.",
    );
    await press('Save profile');
    expect(question()).toContain(
      "Chicken breast isn't marked as vegan. Saving moves the plan to Needs review until it changes.",
    );
    expect(api.save).not.toHaveBeenCalled();
    await press('Save and hold');
    await pass(1000);
    expect(api.save).toHaveBeenCalledOnce();
    expect(toasts.success.mock.calls[0]?.[0]).toBe(
      'Dietary profile saved. Plan v3 now needs review.',
    );
  });

  it('says which plan is held when it was published between the check and the save', async () => {
    api.save.mockResolvedValue({ planFlagged: true });
    api.heldPlan.mockResolvedValue({ id: 'q', version: 4 });
    await draw();
    await press('Milk');
    await press('Save profile');
    await pass(1000);
    expect(toasts.success.mock.calls[0]?.[0]).toBe(
      'Dietary profile saved. Plan v4 now needs review.',
    );
  });

  it.each([
    ['names the plan that is held, not the one the coach agreed to', 4, true, ' Plan v4'],
    ['names the agreed plan when the held one cannot be read', null, true, ' Plan v3'],
    ['names no plan when the save held none after all', 3, false, ''],
  ])('%s', async (_name, version, planFlagged, named) => {
    api.preview.mockResolvedValue(FLAGGED);
    api.save.mockResolvedValue({ planFlagged });
    if (version === null) api.heldPlan.mockRejectedValue(new TypeError('Failed to fetch'));
    else api.heldPlan.mockResolvedValue({ id: 'q', version });
    await draw();
    await press('Milk');
    await press('Save profile');
    await press('Save and hold');
    await pass(1000);
    expect(toasts.success.mock.calls[0]?.[0]).toBe(
      `Dietary profile saved${named === '' ? '' : `.${named} now needs review.`}`,
    );
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it('saves nothing when the check on the plan fails', async () => {
    api.preview.mockRejectedValue(new TypeError('Failed to fetch'));
    await draw();
    await press('Milk');
    await press('Save profile');
    expect(alertWords()).toContain("The dietary profile wasn't saved.");
    expect(api.save).not.toHaveBeenCalled();
    expect(button('Milk')?.getAttribute('aria-pressed')).toBe('true');
    expect(button('Try again')).toBeDefined();
  });

  it('says a refused save was not saved', async () => {
    api.save.mockRejectedValue(new ApiError(403, 'FORBIDDEN', 'No'));
    await draw();
    await press('Milk');
    await press('Save profile');
    expect(alertWords()).toContain("The dietary profile wasn't saved.The server didn't save it.");
  });

  it('does not send a second save when the lost one had worked', async () => {
    api.save.mockRejectedValue(new TypeError('Failed to fetch'));
    await draw();
    await press('Milk');
    await press('Save profile');
    expect(alertWords()).toContain('The dietary profile may not be saved.');
    api.version = 3;
    api.filed.mockResolvedValue([PEANUT, OKRA, MILK]);
    await press('Try again');
    await pass(1000);
    expect(api.save).toHaveBeenCalledOnce();
    expect(toasts.success.mock.calls[0]?.[0]).toBe('Dietary profile saved');
  });

  const lose = async () => {
    api.save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await press('Save profile');
    expect(alertWords()).toContain('The dietary profile may not be saved.');
    expect(api.refresh).toHaveBeenCalledOnce();
  };
  const codes = (call: number) => (api.save.mock.calls[call]?.[0] ?? []).map((r) => r.code).sort();

  describe.each<[string, Restriction]>([
    ['severe allergy', { type: 'ALLERGY_SEVERE', code: 'allergen:fish' }],
    ['mild allergy', { type: 'ALLERGY_MILD', code: 'allergen:fish', note: 'raw only' }],
    ['food rule', { type: 'RELIGIOUS', code: 'diet:halal' }],
    ['disliked food', { type: 'DISLIKE', code: 'food:karela' }],
    ['preferred food', { type: 'PREFERRED', code: 'preferred:f1', note: 'Daal' }],
  ])('another coach and a %s, around a lost save', (_kind, entry) => {
    it.each([true, false])(
      'leaves it off when they removed it (first try stored: %s)',
      async (isStored) => {
        api.profile = { version: 2, restrictions: [PEANUT, OKRA, entry] };
        await draw();
        await press('Milk');
        await lose();
        api.version = 3;
        api.filed.mockResolvedValue(isStored ? [PEANUT, OKRA, MILK] : [PEANUT, OKRA]);
        await press('Try again');
        await pass(1000);
        if (isStored) expect(api.save).toHaveBeenCalledOnce();
        else expect(codes(1)).toEqual(['allergen:milk', 'allergen:peanut', 'food:okra']);
        expect(toasts.success).toHaveBeenCalledOnce();
      },
    );

    it.each([true, false])(
      'leaves it off when this coach then changes something else (first try stored: %s)',
      async (isStored) => {
        api.profile = { version: 2, restrictions: [PEANUT, OKRA, entry] };
        await draw();
        await press('Milk');
        await lose();
        api.version = 3;
        api.filed.mockResolvedValue(isStored ? [PEANUT, OKRA, MILK] : [PEANUT, OKRA]);
        await press('Egg');
        await press('Save profile');
        await pass(1000);
        expect(codes(1)).toEqual(['allergen:egg', 'allergen:milk', 'allergen:peanut', 'food:okra']);
      },
    );

    it.each([true, false])(
      'keeps it when they added it (first try stored: %s)',
      async (isStored) => {
        await draw();
        await press('Milk');
        await lose();
        api.version = 3;
        api.filed.mockResolvedValue(isStored ? [PEANUT, OKRA, MILK, entry] : [PEANUT, OKRA, entry]);
        await press('Egg');
        await press('Save profile');
        await pass(1000);
        expect(codes(1)).toEqual(
          ['allergen:egg', 'allergen:milk', 'allergen:peanut', 'food:okra', entry.code].sort(),
        );
      },
    );
  });

  const CHANGED_WORDS =
    'The details changed since you opened this form.The form shows the newest ones. Check them, then save again.';

  const notSavedWords = (names: string) =>
    `The details changed since you opened this form.${names} saved yet. Check the list, then save again.`;

  describe.each<[string, Restriction, string]>([
    ['severe allergy', { type: 'ALLERGY_SEVERE', code: 'allergen:fish' }, 'Fish'],
    ['mild allergy', { type: 'ALLERGY_MILD', code: 'allergen:fish', note: 'raw only' }, 'Fish'],
    ['food rule', { type: 'RELIGIOUS', code: 'religious:halal' }, 'Halal'],
    ['preferred food', { type: 'PREFERRED', code: 'preferred:f1', note: 'Daal' }, 'Daal'],
  ])('a %s this coach took off, after a lost save', (_kind, entry, name) => {
    const isOn = () => button(name)?.getAttribute('aria-pressed') === 'true';
    const takeOffAndLose = async () => {
      api.profile = { version: 2, restrictions: [PEANUT, OKRA, entry] };
      api.filed.mockResolvedValue([PEANUT, OKRA, entry]);
      await draw();
      await press(name);
      await press('Milk');
      api.filed.mockResolvedValue([PEANUT, OKRA, entry]);
      await lose();
      expect(isOn()).toBe(false);
    };

    it.each([true, false])(
      'comes back on screen, and nothing is sent, when it is on a newer list (first try stored: %s)',
      async (isStored) => {
        await takeOffAndLose();
        api.version = 4;
        api.filed.mockResolvedValue([PEANUT, OKRA, ...(isStored ? [MILK] : []), entry]);
        await press('Try again');
        await pass(1000);
        expect(api.save).toHaveBeenCalledOnce();
        expect(toasts.success).not.toHaveBeenCalled();
        expect(alertWords()).toBe(isStored ? CHANGED_WORDS : notSavedWords("Milk isn't"));
        expect(isOn()).toBe(true);
        expect(button('Milk')?.getAttribute('aria-pressed')).toBe('true');
        expect(document.activeElement).toBe(button('Save profile'));
      },
    );

    it('stays when the coach then saves the list as shown', async () => {
      await takeOffAndLose();
      api.version = 3;
      api.filed.mockResolvedValue([PEANUT, OKRA, entry]);
      await press('Try again');
      await press('Save profile');
      await pass(1000);
      expect(api.save).toHaveBeenCalledTimes(2);
      expect(codes(1)).toEqual(
        ['allergen:milk', 'allergen:peanut', 'food:okra', entry.code].sort(),
      );
    });

    it('goes when the coach takes it off again', async () => {
      await takeOffAndLose();
      api.version = 4;
      api.filed.mockResolvedValue([PEANUT, OKRA, MILK, entry]);
      await press('Try again');
      await press(name);
      await press('Save profile');
      await pass(1000);
      expect(api.save).toHaveBeenCalledTimes(2);
      expect(codes(1)).toEqual(['allergen:milk', 'allergen:peanut', 'food:okra']);
      expect(toasts.success).toHaveBeenCalledOnce();
    });

    it('goes with "Try again" when the first try was never stored and nobody saved', async () => {
      await takeOffAndLose();
      await press('Try again');
      await pass(1000);
      expect(codes(1)).toEqual(['allergen:milk', 'allergen:peanut', 'food:okra']);
      expect(alertWords()).toBeUndefined();
      expect(toasts.success).toHaveBeenCalledOnce();
    });

    it('is not asked about when only the first try moved the version', async () => {
      await takeOffAndLose();
      api.version = 3;
      api.filed.mockResolvedValue([PEANUT, OKRA, MILK]);
      await press('Try again');
      await pass(1000);
      expect(api.save).toHaveBeenCalledOnce();
      expect(alertWords()).toBeUndefined();
      expect(toasts.success).toHaveBeenCalledOnce();
    });
  });

  describe.each<[string, Restriction, string]>([
    ['severe allergy', MILK, 'Milk'],
    ['food rule', { type: 'RELIGIOUS', code: 'religious:halal' }, 'Halal'],
  ])('a %s this coach added, with no answer and a newer list without it', (_kind, entry, name) => {
    const isOn = () => button(name)?.getAttribute('aria-pressed') === 'true';
    const addAndLose = async () => {
      await draw();
      await press(name);
      await lose();
    };
    const theySave = (version: number, list: Restriction[]) => {
      api.version = version;
      api.filed.mockResolvedValue(list);
    };
    const tryAgain = async () => {
      await press('Try again');
      await pass(1000);
    };
    const isKeptAndNamed = (requests: number) => {
      expect(api.save).toHaveBeenCalledTimes(requests);
      expect(toasts.success).not.toHaveBeenCalled();
      expect(alertWords()).toBe(notSavedWords(`${name} isn't`));
      expect(isOn()).toBe(true);
      expect(document.activeElement).toBe(button('Save profile'));
    };
    const saveSends = async (version: number, list: string[]) => {
      const call = api.save.mock.calls.length;
      await press('Save profile');
      await pass(1000);
      expect(api.save).toHaveBeenCalledTimes(call + 1);
      expect(codes(call)).toEqual([...list].sort());
      expect(api.save.mock.calls[call]?.[1]).toBe(version);
      expect(toasts.success).toHaveBeenCalledOnce();
      expect(nav.back).toHaveBeenCalledOnce();
    };

    it.each([
      ['others saved twice and nobody removed it', [PEANUT, OKRA, FISH], ['allergen:fish']],
      ['another coach removed it', [PEANUT, OKRA], []],
    ] as const)(
      'stays, is named, and is sent by "Save profile" when %s',
      async (_n, list, more) => {
        await addAndLose();
        theySave(4, [...list]);
        await tryAgain();
        isKeptAndNamed(1);
        await saveSends(4, [entry.code, 'allergen:peanut', 'food:okra', ...more]);
      },
    );

    it('is sent too when it was removed after a second lost save', async () => {
      await addAndLose();
      theySave(3, [PEANUT, OKRA, entry]);
      await press('Egg');
      api.save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
      await press('Save profile');
      await pass(1000);
      theySave(4, [PEANUT, OKRA]);
      await tryAgain();
      expect(api.save).toHaveBeenCalledTimes(2);
      expect(toasts.success).not.toHaveBeenCalled();
      expect(alertWords()).toBe(notSavedWords(`${name} and Egg aren't`));
      expect(isOn()).toBe(true);
      await saveSends(4, [entry.code, 'allergen:egg', 'allergen:peanut', 'food:okra']);
    });

    it('is left off when the coach unticks it after the alert', async () => {
      await addAndLose();
      theySave(4, [PEANUT, OKRA]);
      await tryAgain();
      await press(name);
      expect(isOn()).toBe(false);
      await press('Save profile');
      await pass(1000);
      expect(api.save).toHaveBeenCalledOnce();
      expect(nav.back).toHaveBeenCalledOnce();
    });

    it('is asked about before the form closes after the alert', async () => {
      await addAndLose();
      theySave(4, [PEANUT, OKRA]);
      await tryAgain();
      await press('Cancel');
      expect(question()).toContain('dietary profile will not be saved.');
      expect(nav.back).not.toHaveBeenCalled();
    });
  });

  it.each([
    [['Milk', 'Egg'], 'Milk and Egg'],
    [['Milk', 'Egg', 'Tree Nut'], 'Milk, Egg and Tree Nut'],
  ])('names every entry of the coach that is not saved: %s', async (added, names) => {
    await draw();
    for (const name of added) await press(name);
    await lose();
    api.version = 4;
    await press('Try again');
    await pass(1000);
    expect(alertWords()).toBe(notSavedWords(`${names} aren't`));
  });

  it('asks about an allergy put back after a lost save, also when a later try was refused', async () => {
    await draw();
    await press('Peanut');
    await lose();
    await press('Peanut');
    api.version = 4;
    api.save.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'No'));
    await press('Milk');
    await press('Save profile');
    expect(alertWords()).toContain('The dietary profile may not be saved.');
    await press('Peanut');
    await press('Save profile');
    await pass(1000);
    expect(api.save).toHaveBeenCalledTimes(2);
    expect(alertWords()).toBe(notSavedWords("Milk isn't"));
    expect(button('Peanut')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('puts an allergy back on the server when the lost save had removed it', async () => {
    await draw();
    await press('Peanut');
    await lose();
    api.version = 3;
    api.filed.mockResolvedValue([OKRA]);
    await press('Peanut');
    await press('Save profile');
    await pass(1000);
    expect(codes(1)).toEqual(['allergen:peanut', 'food:okra']);
    expect(toasts.success).toHaveBeenCalledOnce();
  });

  it('saves the whole list on the screen after a lost save, with a new allergy too', async () => {
    await draw();
    await press('Peanut');
    await press('Milk');
    await lose();
    api.version = 3;
    api.filed.mockResolvedValue([OKRA, MILK]);
    await press('Peanut');
    await press('Save profile');
    await pass(1000);
    expect(codes(1)).toEqual(['allergen:milk', 'allergen:peanut', 'food:okra']);
  });

  it('takes off what only the lost save had added, and keeps what another tab added', async () => {
    const egg: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:egg' };
    await draw();
    await press('Milk');
    await lose();
    api.version = 3;
    api.filed.mockResolvedValue([PEANUT, OKRA, MILK, egg]);
    await press('Milk');
    await press('Save profile');
    await pass(1000);
    expect(codes(1)).toEqual(['allergen:egg', 'allergen:peanut', 'food:okra']);
  });

  it('keeps the lost save in mind when the next one is refused', async () => {
    await draw();
    await press('Peanut');
    await lose();
    api.save.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'No'));
    await press('Try again');
    expect(alertWords()).toContain('The dietary profile may not be saved.');
    api.version = 3;
    api.filed.mockResolvedValue([OKRA]);
    await press('Peanut');
    await press('Save profile');
    await pass(1000);
    expect(codes(2)).toEqual(['allergen:peanut', 'food:okra']);
  });

  it('asks before leaving after a lost save, also with the old list back on screen', async () => {
    await draw();
    await press('Peanut');
    await lose();
    await press('Peanut');
    await press('Cancel');
    await pass(300);
    expect(question()).toContain('may still be saved.');
  });

  it('keeps an allergy that another tab saved while "Hold plan" was open', async () => {
    const shellfish: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:shellfish' };
    api.preview.mockResolvedValue(FLAGGED);
    await draw();
    await press('Milk');
    await press('Save profile');
    api.filed.mockResolvedValue([PEANUT, OKRA, shellfish]);
    await press('Save and hold');
    expect(codes(0)).toEqual([
      'allergen:milk',
      'allergen:peanut',
      'allergen:shellfish',
      'food:okra',
    ]);
  });

  const CHANGED = () => new ApiError(409, 'DIETARY_PROFILE_CHANGED', 'Changed');

  it('sends the version of the list it read (O523)', async () => {
    await draw();
    await press('Milk');
    await press('Save profile');
    expect(api.save.mock.calls[0]?.[1]).toBe(2);
  });

  it('reads again and saves both when another tab saved first (O523)', async () => {
    const egg: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:egg' };
    await draw();
    await press('Milk');
    api.save.mockImplementationOnce(() => {
      api.version = 3;
      api.filed.mockResolvedValue([PEANUT, OKRA, egg]);
      return Promise.reject(CHANGED());
    });
    await press('Save profile');
    await pass(1000);
    expect(api.save).toHaveBeenCalledTimes(2);
    expect(codes(1)).toEqual(['allergen:egg', 'allergen:milk', 'allergen:peanut', 'food:okra']);
    expect(api.save.mock.calls[1]?.[1]).toBe(3);
    expect(toasts.success).toHaveBeenCalledOnce();
  });

  it.each<[string, Restriction]>([
    ['severe allergy', { type: 'ALLERGY_SEVERE', code: 'allergen:fish' }],
    ['mild allergy', { type: 'ALLERGY_MILD', code: 'allergen:fish', note: 'raw only' }],
    ['food rule', { type: 'RELIGIOUS', code: 'diet:halal' }],
    ['disliked food', { type: 'DISLIKE', code: 'food:karela' }],
    ['preferred food', { type: 'PREFERRED', code: 'preferred:f1', note: 'Daal' }],
  ])(
    'leaves a %s off that another coach removed between the check of a retry and its save',
    async (_kind, entry) => {
      api.profile = { version: 2, restrictions: [PEANUT, OKRA, entry] };
      api.filed.mockResolvedValue([PEANUT, OKRA, entry]);
      await draw();
      await press('Milk');
      await lose();
      api.save.mockImplementationOnce(() => {
        api.version = 3;
        api.filed.mockResolvedValue([PEANUT, OKRA]);
        return Promise.reject(CHANGED());
      });
      await press('Try again');
      await pass(1000);
      expect(api.save).toHaveBeenCalledTimes(3);
      expect(codes(2)).toEqual(['allergen:milk', 'allergen:peanut', 'food:okra']);
      expect(api.save.mock.calls[2]?.[1]).toBe(3);
      expect(toasts.success).toHaveBeenCalledOnce();
    },
  );

  it('asks when an allergy came back between the check of a retry and its save (O523)', async () => {
    await draw();
    await press('Peanut');
    await lose();
    api.save.mockImplementationOnce(() => {
      api.version = 4;
      return Promise.reject(CHANGED());
    });
    await press('Try again');
    await pass(1000);
    expect(api.save).toHaveBeenCalledTimes(2);
    expect(alertWords()).toBe(CHANGED_WORDS);
    expect(button('Peanut')?.getAttribute('aria-pressed')).toBe('true');
    expect(toasts.success).not.toHaveBeenCalled();
  });

  it('shows what another coach added once the save was refused twice', async () => {
    await draw();
    await press('Milk');
    api.save.mockImplementation(() => Promise.reject(CHANGED()));
    api.refresh.mockImplementation(() => {
      const egg: Restriction = { type: 'ALLERGY_SEVERE', code: 'allergen:egg' };
      api.profile = { version: 4, restrictions: [PEANUT, OKRA, egg] };
    });
    await press('Save profile');
    await pass(400);
    expect(alertWords()).toContain('Someone else is changing it too.');
    expect(['Egg', 'Milk', 'Peanut'].map((n) => button(n)?.getAttribute('aria-pressed'))).toEqual([
      'true',
      'true',
      'true',
    ]);
    expect(api.refresh).toHaveBeenCalledOnce();
    api.refresh.mockReset();
  });

  it('asks before the hold when the plan answer changed with the other save (O523)', async () => {
    await draw();
    await press('Milk');
    api.save.mockImplementationOnce(() => {
      api.version = 3;
      api.preview.mockResolvedValue(FLAGGED);
      return Promise.reject(CHANGED());
    });
    await press('Save profile');
    await pass(300);
    expect(api.save).toHaveBeenCalledOnce();
    expect(question()).toContain('Hold plan v3 for review?');
    expect(document.activeElement?.textContent).toBe('Keep editing');
    await press('Save and hold');
    expect(api.save).toHaveBeenCalledTimes(2);
  });

  it('stops after a second change in a row, and says so (O523)', async () => {
    await draw();
    await press('Milk');
    api.save.mockImplementation(() => Promise.reject(CHANGED()));
    await press('Save profile');
    await pass(400);
    expect(api.save).toHaveBeenCalledTimes(2);
    expect(alertWords()).toBe(
      "The dietary profile wasn't saved.Someone else is changing it too. Everything you entered is still here.",
    );
    expect(button('Try again')).toBeDefined();
  });

  it('sends the same list again after a lost save, so a late one is refused (O523)', async () => {
    await draw();
    await press('Peanut');
    await lose();
    await press('Peanut');
    await press('Save profile');
    await pass(1000);
    expect(api.save).toHaveBeenCalledTimes(2);
    expect(codes(1)).toEqual(['allergen:peanut', 'food:okra']);
    expect(toasts.success).toHaveBeenCalledOnce();
  });

  it('asks again when the plan check has another answer at "Save and hold"', async () => {
    api.preview.mockResolvedValue(FLAGGED);
    await draw();
    await press('Milk');
    await press('Save profile');
    const [lassi] = FLAGGED.conflicts;
    api.preview.mockResolvedValue({
      ...FLAGGED,
      conflicts: [lassi, { ...lassi, itemId: 'j', foodId: 'q', foodName: 'Prawns' }],
    });
    await press('Save and hold');
    expect(api.save).not.toHaveBeenCalled();
    expect(question()).toContain('2 foods in the published plan');
    await press('Save and hold');
    expect(api.save).toHaveBeenCalledOnce();
  });

  it('says the plan needs review when the lost "Save and hold" had worked', async () => {
    api.preview.mockResolvedValue(FLAGGED);
    await draw();
    await press('Milk');
    await press('Save profile');
    api.save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await press('Save and hold');
    api.version = 3;
    api.filed.mockResolvedValue([PEANUT, OKRA, MILK]);
    api.preview.mockResolvedValue({
      planFlagged: false,
      plan: null,
      conflicts: [],
      ruleConflicts: [],
    });
    await press('Try again');
    await pass(1000);
    expect(api.save).toHaveBeenCalledOnce();
    expect(toasts.success.mock.calls[0]?.[0]).toBe(
      'Dietary profile saved. Plan v3 now needs review.',
    );
  });

  it('locks every way out while it checks the plan and saves (O532)', async () => {
    let refuse: (error: Error) => void = () => undefined;
    let answer: (preview: object) => void = () => undefined;
    api.preview.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    api.save.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
    await draw();
    await press('Milk');
    await press('Save profile');
    const tryAll = async () => {
      for (const name of ['Cancel', 'Close']) {
        expect(button(name)?.getAttribute('aria-disabled')).toBe('true');
        await press(name);
      }
      act(() => {
        document.body.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        document.querySelector<HTMLElement>('.scrim')?.click();
      });
      await pass(300);
      expect(question()).toBeUndefined();
      expect(nav.back).not.toHaveBeenCalled();
    };
    await tryAll();
    answer(CLEAR);
    await pass(10);
    expect(api.save).toHaveBeenCalledOnce();
    await tryAll();
    refuse(new ApiError(403, 'FORBIDDEN', 'No'));
    await pass(300);
    expect(button('Cancel')?.getAttribute('aria-disabled')).toBeNull();
    await press('Cancel');
    expect(question()).toContain('Discard changes?');
  });

  it('sends nothing when a dock press asks to leave while the plan is being checked', async () => {
    let answer: (preview: object) => void = () => undefined;
    api.preview.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await draw();
    await press('Milk');
    await press('Save profile');
    act(() => void gdDockHeld(nav.back));
    expect(question()).toContain('Discard changes?');
    await act(async () => {
      answer(CLEAR);
      await Promise.resolve();
    });
    await press('Discard');
    await pass(1000);
    expect(api.save).not.toHaveBeenCalled();
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it('adds a preferred food as a chip that a press removes', async () => {
    await draw();
    await press('Add a food');
    await pass(500);
    await press('DaalAdd');
    await press('Done');
    await pass(500);
    expect(button('Daal')?.getAttribute('aria-pressed')).toBe('true');
    act(() => button('Daal')?.focus());
    await press('Daal');
    expect(button('Daal')).toBeUndefined();
    expect(document.activeElement?.textContent).toBe('Add a food');
  });
});
