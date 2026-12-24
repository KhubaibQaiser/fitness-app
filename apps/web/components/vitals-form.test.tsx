// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
const api = vi.hoisted(() => ({
  record: vi.fn(),
  onFile: vi.fn(),
  refresh: vi.fn(),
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
vi.mock('../../../packages/ui/src/components/toast-host', async (original) => ({
  ...(await original<object>()),
  toast: toasts,
}));
const VITALS = {
  items: [
    {
      id: 'v2',
      recordedOn: '2026-12-13',
      recordedAt: '2026-12-13T09:00:00Z',
      weightKg: 78,
      waistCm: null,
    },
    {
      id: 'v1',
      recordedOn: '2026-10-31',
      recordedAt: '2026-10-31T09:00:00Z',
      weightKg: 80,
      waistCm: 86,
    },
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
    useClientDetail: () => ({
      ...loaded({
        client: {
          name: 'Demo Client',
          sex: 'F',
          dob: '1992-03-12',
          heightCm: 165,
          medicalFlags: null,
        },
      }),
      ...api.detail,
    }),
    useVitals: () => loaded(VITALS),
    useRecordVitalsHeld: () => ({
      record: api.record,
      onFile: api.onFile,
      refresh: api.refresh,
    }),
  };
});

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { VitalsForm } = await import('../../../packages/app/src/features/vitals-form/vitals-form');
const { ApiError } = await import('@gymos/contracts');

let root: Root;
let host: HTMLElement;

const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const draw = async (direct = false) => {
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <button type="button">behind</button>
        <VitalsForm clientId="c1" direct={direct} />
      </TamaguiProvider>,
    ),
  );
  await pass(500);
};
const input = (id: string) => document.getElementById(`vitals-${id}`) as HTMLInputElement;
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
const escape = () =>
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
  });
const question = () => document.querySelector('[role=alertdialog]');

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({ now: new Date(2026, 11, 23, 9) });
  vi.clearAllMocks();
  api.record.mockResolvedValue({});
  api.onFile.mockResolvedValue([]);
  onlineManager.setOnline(true);
  api.detail = {};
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
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('the weigh-in and vitals form (S09)', () => {
  it('is a dialog named by its title, holds the page behind it and starts on Weight', async () => {
    await draw();
    const dialog = document.querySelector('[role=dialog]');
    expect(
      document.getElementById(dialog?.getAttribute('aria-labelledby') ?? '')?.textContent,
    ).toBe('Weigh-in and vitals');
    expect(document.activeElement).toBe(input('weight'));
    expect(host.querySelector('button')?.inert).toBe(true);
  });

  it('is a page on the phone, with the way back named, and no field takes focus', async () => {
    width.now = 390;
    await draw();
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(document.querySelector('[aria-label="Back to Demo Client"]')).not.toBeNull();
    expect(document.activeElement?.tagName).not.toBe('INPUT');
  });

  it('goes from the title down to the wells on the phone with no level left out', async () => {
    width.now = 390;
    await draw();
    const levels = [...document.querySelectorAll('h1,h2,h3')].map((h) => h.tagName);
    expect(levels).toEqual(['H1', 'H2', 'H3', 'H3']);
    expect(document.querySelector('h2')?.textContent).toBe('Demo Client');
  });

  it('has no body fat field, only the estimate', async () => {
    await draw();
    expect([...document.querySelectorAll('input')].map((i) => i.id)).not.toContain(
      'vitals-bodyFat',
    );
    expect(document.querySelectorAll('input')).toHaveLength(11);
    expect(document.body.textContent).toContain('From the waist of 31 Oct');
    type('waist', '90');
    expect(document.body.textContent).toContain('From height and this waist');
  });

  it('shows last readings in the placeholders, and the change from the last weight', async () => {
    await draw();
    expect(input('waist').placeholder).toBe('Last 86');
    expect(document.body.textContent).toContain('Last: 78');
    type('weight', '60');
    expect(document.body.textContent).toContain('Check the number.');
  });

  it('asks for at least one measurement and sends nothing', async () => {
    await draw();
    await press('Save vitals');
    expect(document.querySelector('.alert')?.textContent).toBe(
      'Enter at least one measurementFill in only what was measured.',
    );
    expect(api.record).not.toHaveBeenCalled();
  });

  it('opens the section of the first problem and puts focus on it', async () => {
    await draw();
    type('sys', '118');
    await press('Save vitals');
    await pass(300);
    expect(api.record).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(input('dia'));
    expect(document.querySelectorAll('.ah[aria-expanded=true]')).toHaveLength(1);
  });

  it('saves, holds the check 700 ms, redraws the page as it closes, and says so', async () => {
    await draw();
    type('weight', '77.4');
    await press('Save vitals');
    expect(api.record).toHaveBeenCalledWith({ weightKg: 77.4 });
    await pass(690);
    expect(api.refresh).not.toHaveBeenCalled();
    expect(nav.back).not.toHaveBeenCalled();
    await pass(200);
    expect(api.refresh).toHaveBeenCalledOnce();
    expect(nav.back).toHaveBeenCalledOnce();
    expect(toasts.success).toHaveBeenCalledWith('Vitals saved for Demo', undefined, 4000);
  });

  it('keeps everything after a save that never went out, and editing takes the words back', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    onlineManager.setOnline(false);
    api.record.mockRejectedValue(new TypeError('Failed to fetch'));
    await draw();
    type('weight', '77.4');
    await press('Save vitals');
    await pass(400);
    expect(document.querySelector('.alert')?.textContent).toBe(
      "The vitals weren't saved.The connection dropped. Everything you entered is still here.",
    );
    expect(input('weight').value).toBe('77.4');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Try again');
    type('weight', '77.5');
    expect(document.querySelector('.alert')).toBeNull();
    expect(nav.back).not.toHaveBeenCalled();
  });

  it('refreshes and says so when the coach has left before the answer', async () => {
    let answer: (value: object) => void = () => undefined;
    api.record.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await draw();
    type('weight', '77.4');
    await press('Save vitals');
    act(() => root.render(null));
    await act(async () => {
      answer({});
      await Promise.resolve();
    });
    await pass(1000);
    expect(api.refresh).toHaveBeenCalledOnce();
    expect(toasts.success).toHaveBeenCalledOnce();
    expect(nav.back).not.toHaveBeenCalled();
  });

  it.each([
    ['fails', false, 'error', "The vitals weren't saved."],
    ['is not known', true, 'warning', 'The vitals may not be saved.'],
  ] as const)(
    'says so in its own tone when the save %s after the coach has left (O610)',
    async (_name, online, tone, words) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      onlineManager.setOnline(online);
      let lose = (_error: unknown): void => undefined;
      api.record.mockReturnValue(new Promise((_answer, reject) => (lose = reject)));
      await draw();
      type('weight', '77.4');
      await press('Save vitals');
      act(() => root.render(null));
      lose(new TypeError('Failed to fetch'));
      await pass(100);
      expect(toasts[tone].mock.calls).toEqual([[words]]);
      expect(toasts[tone === 'error' ? 'warning' : 'error']).not.toHaveBeenCalled();
    },
  );
});

describe('a save with no clear answer', () => {
  const stored = (id: string, weightKg: number) => ({ id, weightKg });
  const lose = async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.record.mockRejectedValue(new TypeError('Failed to fetch'));
    await draw();
    type('weight', '77.4');
    await press('Save vitals');
    await pass(100);
  };
  const alertWords = () => document.querySelector('.alert')?.textContent;

  it('is a save when the reading is in the history', async () => {
    api.onFile.mockResolvedValue([stored('new', 77.4)]);
    await lose();
    await pass(1000);
    expect(alertWords()).toBeUndefined();
    expect(toasts.success).toHaveBeenCalledOnce();
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it.each([true, false])(
    'is not known after the time limit, and Cancel works again (online: %s)',
    async (online) => {
      onlineManager.setOnline(online);
      let over = (_error: unknown): void => undefined;
      api.record.mockImplementation(() => new Promise((_answer, reject) => (over = reject)));
      await draw();
      type('weight', '77.4');
      await press('Save vitals');
      await pass(100);
      expect(named('Cancel')?.getAttribute('aria-disabled')).toBe('true');
      over(new DOMException('The operation timed out.', 'TimeoutError'));
      await pass(100);
      expect(alertWords()).toContain('The vitals may not be saved.');
      expect(named('Cancel')?.getAttribute('aria-disabled')).not.toBe('true');
      await press('Cancel');
      await pass(300);
      expect(question()?.textContent).toContain('may still be saved');
    },
  );

  it('says it is not known, and looks again before it sends a second time', async () => {
    await lose();
    expect(alertWords()).toBe(
      "The vitals may not be saved.The save wasn't confirmed, and they aren't in the history yet. Everything you entered is still here.",
    );
    api.onFile.mockResolvedValue([stored('new', 77.4)]);
    await press('Try again');
    await pass(1000);
    expect(api.record).toHaveBeenCalledOnce();
    expect(toasts.success).toHaveBeenCalledOnce();
  });

  it('never sends again while the history cannot be read', async () => {
    api.onFile.mockRejectedValue(new TypeError('Failed to fetch'));
    await lose();
    expect(alertWords()).toContain("the history couldn't be checked");
    await press('Try again');
    await pass(100);
    expect(api.record).toHaveBeenCalledOnce();
  });

  it('sends again once the history shows the first try did not arrive', async () => {
    await lose();
    api.record.mockResolvedValue({});
    await press('Try again');
    await pass(1000);
    expect(api.record).toHaveBeenCalledTimes(2);
    expect(toasts.success).toHaveBeenCalledOnce();
  });

  it('reads the client again, and still asks before leaving with the field cleared', async () => {
    await lose();
    expect(api.refresh).toHaveBeenCalledOnce();
    type('weight', '');
    await press('Cancel');
    await pass(300);
    expect(question()?.textContent).toContain('The measurements for Demo may still be saved.');
    expect(nav.back).not.toHaveBeenCalled();
    await press('Leave');
    await pass(300);
    act(() => root.render(null));
    expect(nav.back).toHaveBeenCalledOnce();
    expect(api.refresh).toHaveBeenCalledTimes(2);
  });

  it('is saved when the server says it already was, also when the history cannot be read', async () => {
    api.onFile.mockRejectedValue(new TypeError('Failed to fetch'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.record.mockRejectedValue(new ApiError(409, 'ALREADY_SAVED', 'x'));
    await draw();
    type('weight', '77.4');
    await press('Save vitals');
    await pass(1000);
    expect(alertWords()).toBeUndefined();
    expect(toasts.success).toHaveBeenCalledOnce();
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it.each([
    ['its key was used before', 422, 'IDEMPOTENCY_CONFLICT'],
    ['there were too many requests', 429, 'RATE_LIMITED'],
  ])('still may be saved when the next try is told that %s', async (_name, status, code) => {
    await lose();
    api.record.mockRejectedValue(new ApiError(status, code, 'x'));
    await press('Try again');
    await pass(100);
    expect(api.record).toHaveBeenCalledTimes(2);
    expect(alertWords()).toContain('The vitals may not be saved.');
  });

  it('says the first try was saved when the values changed since', async () => {
    await lose();
    type('weight', '77.9');
    api.onFile.mockResolvedValue([stored('new', 77.4)]);
    await press('Save vitals');
    await pass(100);
    expect(api.record).toHaveBeenCalledOnce();
    expect(alertWords()).toContain('Your first try was saved.');
  });
});

describe('leaving the form', () => {
  it.each([1440, 390])('locks every way out while it saves, at %i px (O532)', async (px) => {
    width.now = px;
    let refuse: (error: Error) => void = () => undefined;
    api.record.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
    await draw();
    type('weight', '77.4');
    await press('Save vitals');
    const back = px === 390 ? 'Back to Demo Client' : 'Close';
    for (const name of ['Cancel', back]) {
      expect(named(name)?.getAttribute('aria-disabled')).toBe('true');
      await press(name);
    }
    escape();
    act(() => document.querySelector<HTMLElement>('.scrim')?.click());
    await pass(300);
    expect(question()).toBeNull();
    expect(nav.back).not.toHaveBeenCalled();
    refuse(new Error('refused'));
    await pass(300);
    for (const name of ['Cancel', back])
      expect(named(name)?.getAttribute('aria-disabled')).toBeNull();
    await press('Cancel');
    await pass(300);
    expect(question()?.textContent).toContain('1 measurement for Demo');
  });

  it('goes at once when nothing was typed', async () => {
    await draw();
    await press('Cancel');
    await pass(200);
    expect(question()).toBeNull();
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it('opened from its own address, goes to the client', async () => {
    await draw(true);
    await press('Close');
    await pass(200);
    expect(nav.back).not.toHaveBeenCalled();
    expect(nav.replace.mock.calls[0]?.[0]).toBe('/clients/c1');
  });

  it('asks first with something typed: Escape stays, Discard leaves', async () => {
    await draw();
    type('weight', '77.4');
    act(() => document.querySelector<HTMLElement>('[aria-label=Close]')?.focus());
    escape();
    await pass(300);
    expect(question()?.textContent).toContain('1 measurement for Demo will not be saved.');
    expect(document.activeElement?.textContent).toBe('Keep editing');
    escape();
    await pass(300);
    expect(question()).toBeNull();
    expect(input('weight').value).toBe('77.4');
    await press('Cancel');
    await pass(300);
    await press('Discard');
    await pass(300);
    expect(nav.back).toHaveBeenCalledOnce();
    expect(api.record).not.toHaveBeenCalled();
  });
});

describe('when the client did not load', () => {
  it('says so and offers a retry, with no buttons to save', async () => {
    const refetch = vi.fn();
    api.detail = { isError: true, isSuccess: false, data: undefined, refetch };
    await draw();
    expect(document.body.textContent).toContain('Could not load the vitals');
    expect(document.body.textContent).not.toContain('Save vitals');
    await press('Try again');
    expect(refetch).toHaveBeenCalledOnce();
  });
});
