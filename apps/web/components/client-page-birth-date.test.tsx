// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
const api = vi.hoisted(() => ({
  save: vi.fn(),
  savedFirst: vi.fn(),
  show: vi.fn(),
  refresh: vi.fn(),
  reread: vi.fn(),
}));
const toasts = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('../../../packages/app/src/api', () => ({ useSaveBirthDateHeld: () => api }));
vi.mock('../../../packages/ui/src/components/toast-host', async (original) => ({
  ...(await original<object>()),
  toast: toasts,
}));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { ApiError } = await import('@gymos/contracts');
const { ClientPageSteps } =
  await import('../../../packages/app/src/features/client-page/client-page-steps');
const { ClientPageDetails } =
  await import('../../../packages/app/src/features/client-page/client-page-details');
const { BirthDateConfirm } =
  await import('../../../packages/app/src/features/client-birth-date/birth-date-confirm');
const { useBirthDate } =
  await import('../../../packages/app/src/features/client-birth-date/use-birth-date');

const STEP = {
  id: 'dob',
  family: 'draft',
  icon: 'user',
  label: 'Date of birth missing',
  short: 'No birth date',
  sentence: [{ text: 'Targets assume age 30 until a date of birth is added.' }],
  action: 'Add date of birth',
  href: null,
  color: 'draft',
} as const;

const onAdded = vi.fn();
const onGo = vi.fn();
const Page = ({ dob, goalHref }: { dob: string | null; goalHref: string | null }) => {
  const m = useBirthDate({ clientId: 'c1', onFile: dob, goalHref, onAdded, onGo });
  return (
    <>
      <ClientPageSteps
        steps={dob === null ? [STEP] : []}
        calmNext={null}
        deal={false}
        desktop
        birthDate={m}
        onGo={vi.fn()}
      />
      <ClientPageDetails
        groups={dob === null ? [] : [{ rows: [{ label: 'Age', value: '35 yr' }] }]}
        delay={null}
        birthDate={m}
      />
      <BirthDateConfirm m={m} />
    </>
  );
};

let root: Root;
let host: HTMLElement;
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const draw = (dob: string | null, goalHref: string | null = '/clients/c1/goal/new') =>
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <Page dob={dob} goalHref={goalHref} />
      </TamaguiProvider>,
    ),
  );
const calendar = () => host.querySelector('dialog');
const question = () => host.querySelector('[role=alertdialog]');
const pressIn = async (label: string) => {
  const button = [...(question()?.querySelectorAll('button') ?? [])].find(
    (b) => b.textContent === label,
  );
  if (button === undefined) throw new Error(`no button "${label}"`);
  act(() => button.click());
  await pass(10);
  await pass(500);
};
const choose = async (opener: string, day: string) => {
  act(() => host.querySelector<HTMLElement>(opener)?.click());
  await pass(50);
  act(() =>
    [...host.querySelectorAll<HTMLButtonElement>('dialog .days button')]
      .find((b) => b.textContent === day)
      ?.click(),
  );
  await pass(1500);
};
const AGE = '[aria-label="Edit date of birth"]';
const ADD = '.step [role=button]';

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  Reflect.set(Element.prototype, 'animate', () => ({
    finished: Promise.resolve(),
    cancel: () => undefined,
  }));
  vi.useFakeTimers({ now: new Date(2026, 11, 23, 9) });
  vi.clearAllMocks();
  api.savedFirst.mockResolvedValue(null);
  api.save.mockImplementation((picked: string) => Promise.resolve({ dob: picked, isPicked: true }));
  HTMLDialogElement.prototype.showModal = function open() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('adding a date of birth on the client page (O503, O519)', () => {
  it('opens the calendar 30 years back, and asks with the age before it saves', async () => {
    draw(null);
    await choose(ADD, '12');
    expect(question()?.textContent).toContain('Born 12 December 1996, age 30');
    expect(api.save).not.toHaveBeenCalled();
    await pressIn('Save');
    expect(api.savedFirst).toHaveBeenLastCalledWith({ picked: '1996-12-12', from: null });
    expect(api.save).toHaveBeenCalledExactlyOnceWith('1996-12-12');
    expect(toasts.success).toHaveBeenCalledWith('Date of birth saved: 12 Dec 1996');
    expect(onAdded).toHaveBeenCalledOnce();
    expect(question()).toBeNull();
  });

  it('offers the goal after a first date when the goal was made for age 30 and the client is not 30 (O531)', async () => {
    draw(null);
    await choose(ADD, '24');
    expect(question()?.textContent).toContain('Born 24 December 1996, age 29');
    await pressIn('Save');
    expect(question()?.textContent).toBe(
      "Date of birth savedThe goal's calories were worked out for age 30. Open the goal and save it to update them.Not nowOpen goal",
    );
    await pressIn('Open goal');
    expect(onGo).toHaveBeenCalledWith('/clients/c1/goal/new');
  });

  it('says nothing about a goal after a first date when there is none', async () => {
    draw(null, null);
    await choose(ADD, '24');
    await pressIn('Save');
    expect(question()).toBeNull();
    expect(toasts.success).toHaveBeenCalledOnce();
  });
});

describe('correcting a date of birth from the Age row (O519)', () => {
  it('opens on the date on file and shows it beside the new one', async () => {
    draw('1990-03-12');
    act(() => host.querySelector<HTMLElement>(AGE)?.click());
    await pass(50);
    expect(calendar()?.textContent).toContain('March');
    expect(calendar()?.textContent).toContain('1990');
    act(() => host.querySelector<HTMLElement>(AGE)?.click());
    await pass(500);
    await choose(AGE, '20');
    expect(question()?.textContent).toContain('Born 20 March 1990, age 36');
    expect(question()?.textContent).toContain('On file now: 12 March 1990, age 36.');
    await pressIn('Save');
    expect(api.savedFirst).toHaveBeenLastCalledWith({ picked: '1990-03-20', from: '1990-03-12' });
    expect(api.save).toHaveBeenCalledExactlyOnceWith('1990-03-20');
    expect(toasts.success).toHaveBeenCalledWith('Date of birth saved: 20 Mar 1990');
    expect(onAdded).not.toHaveBeenCalled();
  });

  it('says the goal used the old age when the age changed, with the way to Goal', async () => {
    draw('1990-12-24');
    await choose(AGE, '20');
    expect(question()?.textContent).toContain('age 36');
    await pressIn('Save');
    expect(question()?.textContent).toContain(
      "The goal's calories were worked out with the old age.",
    );
    await pressIn('Open goal');
    expect(onGo).toHaveBeenCalledWith('/clients/c1/goal/new');
  });

  it('says nothing about a goal when there is none', async () => {
    draw('1990-12-24', null);
    await choose(AGE, '20');
    await pressIn('Save');
    expect(question()).toBeNull();
    expect(toasts.success).toHaveBeenCalledOnce();
  });

  it('never says a date was saved when another tab had put another one', async () => {
    api.savedFirst.mockResolvedValueOnce({ dob: '1971-01-02', isPicked: false });
    draw('1990-12-24');
    await choose(AGE, '20');
    await pressIn('Save');
    expect(toasts.success).not.toHaveBeenCalled();
    expect(question()?.textContent).toBe(
      'Born 20 December 1990, age 36Your date was not saved. Another one was saved first: 2 January 1971, age 55.CancelSave',
    );
    expect(api.save).not.toHaveBeenCalled();
    await pressIn('Save');
    expect(api.savedFirst).toHaveBeenLastCalledWith({ picked: '1990-12-20', from: '1971-01-02' });
    expect(api.save).toHaveBeenCalledExactlyOnceWith('1990-12-20');
  });

  it('locks Cancel, Escape and a press outside while it saves (O532), and "Try again" sends the date again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let refuse: (error: Error) => void = () => undefined;
    api.save.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          refuse = reject;
        }),
    );
    draw('1990-12-24');
    await choose(AGE, '20');
    await pressIn('Save');
    expect(question()?.querySelector('.keep')?.getAttribute('aria-disabled')).toBe('true');
    await pressIn('Cancel');
    act(() => {
      host.querySelector<HTMLElement>('.gd-ask-s')?.click();
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
    });
    await pass(500);
    expect(question()?.textContent).toContain('Saving…');
    expect(question()?.querySelector('[aria-busy=true]')?.textContent).toBe('Saving…');
    refuse(new ApiError(403, 'FORBIDDEN', 'No'));
    await pass(500);
    expect(question()?.querySelector('.keep')?.getAttribute('aria-disabled')).toBeNull();
    const line = question()?.querySelector('[role=alert]');
    expect(line?.textContent).toContain("The date of birth wasn't saved.");
    expect(line?.querySelector('svg')).not.toBeNull();
    api.save.mockClear();
    await pressIn('Try again');
    expect(api.savedFirst).toHaveBeenLastCalledWith({ picked: '1990-12-20', from: '1990-12-24' });
    expect(api.save).toHaveBeenCalledExactlyOnceWith('1990-12-20');
  });

  it.each([true, false])(
    'is not known after the time limit, and Cancel works again (online: %s)',
    async (online) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      onlineManager.setOnline(online);
      let over = (_error: unknown): void => undefined;
      api.save.mockImplementationOnce(() => new Promise((_answer, reject) => (over = reject)));
      draw('1990-12-24');
      await choose(AGE, '20');
      await pressIn('Save');
      expect(question()?.querySelector('.keep')?.getAttribute('aria-disabled')).toBe('true');
      over(new DOMException('The operation timed out.', 'TimeoutError'));
      await pass(500);
      onlineManager.setOnline(true);
      expect(question()?.textContent).toContain(
        "The date of birth may not be saved. The save wasn't confirmed.",
      );
      expect(question()?.textContent).not.toContain("wasn't saved");
      await pressIn('Cancel');
      expect(question()).toBeNull();
    },
  );

  describe('when the answer comes after the coach has left (O610)', () => {
    const leaveThen = async (
      answer: () => Promise<{ dob: string; isPicked: boolean }>,
      asked = api.save,
    ) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      let settle = (_value: ReturnType<typeof answer>): void => undefined;
      asked.mockImplementationOnce(() => new Promise((resolve) => (settle = resolve)));
      draw('1990-12-24');
      await choose(AGE, '20');
      await pressIn('Save');
      act(() => root.render(null));
      settle(answer());
      await pass(100);
    };

    it('warns, in two parts, that the date may not be saved', async () => {
      await leaveThen(() => Promise.reject(new TypeError('Failed to fetch')));
      expect(toasts.warning.mock.calls).toEqual([
        [{ title: 'The date of birth may not be saved.', detail: "The save wasn't confirmed." }],
      ]);
      expect(toasts.error).not.toHaveBeenCalled();
    });

    it('says in two parts that a refused date was not saved', async () => {
      await leaveThen(() => Promise.reject(new ApiError(403, 'FORBIDDEN', 'No')));
      expect(toasts.error.mock.calls).toEqual([
        [
          {
            title: "The date of birth wasn't saved.",
            detail: "Your role can't change this client's details.",
          },
        ],
      ]);
      expect(toasts.warning).not.toHaveBeenCalled();
    });

    it('says in two parts that another date was saved first', async () => {
      await leaveThen(
        () => Promise.resolve({ dob: '1971-01-02', isPicked: false }),
        api.savedFirst,
      );
      expect(toasts.error.mock.calls).toEqual([
        [
          {
            title: "The date of birth wasn't saved.",
            detail: 'Another one was saved first: 2 January 1971, age 55.',
          },
        ],
      ]);
    });
  });

  describe('when the client cannot be read before the date is sent', () => {
    const lost = () => new TypeError('Failed to fetch');
    const MAYBE = "The date of birth may not be saved. The save wasn't confirmed.";
    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it.each([
      ['no answer', lost(), 'The connection dropped.'],
      ['a server error', new ApiError(500, 'INTERNAL', 'No'), "The server didn't save it."],
    ])('says it was not saved: %s', async (_name, error, why) => {
      api.savedFirst.mockRejectedValueOnce(error);
      draw('1990-12-24');
      await choose(AGE, '20');
      await pressIn('Save');
      expect(question()?.textContent).toContain(`The date of birth wasn't saved. ${why}`);
      expect(api.save).not.toHaveBeenCalled();
      expect(api.reread).not.toHaveBeenCalled();
    });

    it('still says it may not be saved when the client may not be read after a lost try', async () => {
      api.save.mockRejectedValueOnce(lost());
      draw('1990-12-24');
      await choose(AGE, '20');
      await pressIn('Save');
      api.savedFirst.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'No'));
      await pressIn('Try again');
      expect(question()?.textContent).toContain(MAYBE);
      expect(question()?.textContent).not.toContain('Your role');
      expect(api.save).toHaveBeenCalledOnce();
    });

    it('still says it may not be saved when the coach tries that date again offline', async () => {
      api.save.mockRejectedValueOnce(lost());
      draw('1990-12-24');
      await choose(AGE, '20');
      await pressIn('Save');
      expect(question()?.textContent).toContain(MAYBE);
      api.savedFirst.mockRejectedValueOnce(lost());
      onlineManager.setOnline(false);
      await pressIn('Try again');
      onlineManager.setOnline(true);
      expect(question()?.textContent).toContain(MAYBE);
    });

    it('still says it may not be saved when an earlier try of that date got no answer', async () => {
      api.save.mockRejectedValueOnce(lost());
      draw('1990-12-24');
      await choose(AGE, '20');
      await pressIn('Save');
      expect(question()?.textContent).toContain(MAYBE);
      api.savedFirst.mockRejectedValueOnce(lost());
      await pressIn('Try again');
      expect(question()?.textContent).toContain(MAYBE);
      expect(api.save).toHaveBeenCalledOnce();
      await pressIn('Cancel');
      api.savedFirst.mockRejectedValueOnce(lost());
      await choose(AGE, '21');
      await pressIn('Save');
      expect(question()?.textContent).toContain("The date of birth wasn't saved.");
    });
  });

  it('asks nothing when the day on file is chosen again', async () => {
    draw('1990-03-12');
    await choose(AGE, '12');
    expect(question()).toBeNull();
  });
});
