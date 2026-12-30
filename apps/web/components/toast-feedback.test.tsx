// @vitest-environment jsdom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as DeviceWell from '../../../packages/app/src/features/account/components/account-device-well/account-device-well';
import type { AccountDeviceModel } from '../../../packages/app/src/features/account/use-account-screen';
import type * as Host from './web-toast-host';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

let isCoarse = true;
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('matchMedia', (query: string) => ({
  media: query,
  matches: query === '(pointer: coarse)' && isCoarse,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  addListener: () => undefined,
  removeListener: () => undefined,
}));
Object.assign(Element.prototype, {
  animate: () => ({ finished: Promise.resolve(), cancel: () => undefined }),
});

let isBlocked = false;
let engines: FakeAudio[] = [];
const engineState = () => engines[0]?.state;
let tones: number[] = [];
class FakeAudio {
  state = 'suspended';
  currentTime = 0;
  destination = {};
  constructor() {
    engines = [...engines, this];
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  resume() {
    if (isBlocked) return Promise.reject(new Error('blocked'));
    this.state = 'running';
    return Promise.resolve();
  }
  createGain() {
    const gain = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
    return { gain, connect: vi.fn() };
  }
  createOscillator() {
    return {
      type: '',
      frequency: { value: 0 },
      connect: (next: object) => next,
      start() {
        tones.push(this.frequency.value);
      },
      stop: vi.fn(),
    };
  }
}

const vibrate = vi.fn(() => true);
const setVibrate = (has: boolean) => {
  if (has) Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  else Reflect.deleteProperty(navigator, 'vibrate');
};

let root: Root | undefined;
let say: string[] = [];

let ui: typeof UiKit;
let host: typeof Host;
let device: typeof DeviceWell;
beforeAll(async () => {
  ui = await import('@gymos/ui');
  host = await import('./web-toast-host');
  device =
    await import('../../../packages/app/src/features/account/components/account-device-well/account-device-well');
}, 60_000);

const load = async () => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  const m: AccountDeviceModel = {
    desktop: false,
    narrow: false,
    tiny: false,
    appearance: 'system',
    setAppearance: () => undefined,
    surfaces: 'glass',
    setSurfaces: () => undefined,
    announce: (words) => {
      say = [...say, words];
    },
  };
  await act(async () => {
    root?.render(
      <StrictMode>
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          <device.AccountDeviceWell m={m} />
          <host.WebToastHost />
        </ui.TamaguiProvider>
      </StrictMode>,
    );
    await Promise.resolve();
  });
  return ui.toast;
};

const group = (name: string) => document.querySelector(`[aria-label="${name}"]`);
const pick = async (name: string, choice: string) => {
  const button = [...(group(name)?.querySelectorAll('button, [role=button]') ?? [])].find(
    (el) => el.textContent === choice,
  );
  if (button === undefined) throw new Error(`no ${choice} in ${name}`);
  await act(async () => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await Promise.resolve();
  });
};
const show = async (send: () => unknown) => {
  await act(async () => {
    send();
    await new Promise((done) => setTimeout(done, 30));
  });
};

describe('what a toast does besides showing (ADR-0030)', () => {
  beforeEach(() => {
    localStorage.clear();
    vibrate.mockClear();
    isBlocked = false;
    tones = [];
    say = [];
    isCoarse = true;
    setVibrate(true);
    vi.stubGlobal('AudioContext', FakeAudio);
  });
  afterEach(async () => {
    await show(() => ui.dismissToasts());
    act(() => root?.unmount());
    document.body.innerHTML = '';
  });

  it('buzzes twice, once, for a failed toast only', async () => {
    const toast = await load();
    await show(() => toast.success('Saved.'));
    expect(vibrate).not.toHaveBeenCalled();
    await show(() => toast.error('Failed.'));
    expect(vibrate.mock.calls).toEqual([[[12, 60, 12]]]);
  });

  it('waits to buzz until a third toast has its place', async () => {
    const toast = await load();
    await show(() => toast.success('One.', undefined, 60));
    await show(() => toast.warning('Two.'));
    toast.error('Three.');
    expect(vibrate).not.toHaveBeenCalled();
    await show(() => new Promise((done) => setTimeout(done, 60)));
    await act(() => vi.waitFor(() => expect(vibrate).toHaveBeenCalledTimes(1)));
  });

  it('does not buzz once Vibration is off, and buzzes when it goes on again', async () => {
    const toast = await load();
    await pick('Vibration', 'Off');
    await show(() => toast.error('Failed.'));
    expect(vibrate).not.toHaveBeenCalled();
    await pick('Vibration', 'On');
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(say).toEqual(['Vibration off.', 'Vibration on.']);
  });

  it('does nothing when the choice already on is pressed again', async () => {
    await load();
    await pick('Vibration', 'On');
    await pick('Sounds', 'Off');
    expect(vibrate).not.toHaveBeenCalled();
    expect(say).toEqual([]);
  });

  it('makes no sound, and opens no audio, until Sounds is on', async () => {
    const toast = await load();
    act(() => document.body.click());
    await show(() => toast.success('Saved.'));
    expect(tones).toEqual([]);
    expect(engineState()).not.toBe('running');
  });

  it('plays the tone as Sounds goes on, then one per toast by its kind', async () => {
    const toast = await load();
    expect(document.body.textContent).toContain('A soft tone with every notification.');
    await pick('Sounds', 'On');
    expect(tones).toEqual([660]);
    await show(() => toast.error('Failed.'));
    await show(() => toast.success('Saved.'));
    expect(tones).toEqual([660, 196, 660]);
    expect(engines).toHaveLength(1);
    await pick('Sounds', 'Off');
    act(() => root?.unmount());
    expect(say).toEqual(['Sounds on.', 'Sounds off.']);
  });

  it('stays silent after a reload until the first press, and never plays late', async () => {
    localStorage.setItem('gymos.toastSounds', '1');
    const toast = await load();
    await show(() => toast.error('Failed.'));
    await act(async () => {
      document.body.click();
      await Promise.resolve();
    });
    expect(tones).toEqual([]);
    await show(() => toast.warning('Not saved yet.'));
    expect(tones).toEqual([330]);
  });

  it('stops the audio engine when Sounds goes off', async () => {
    await load();
    await pick('Sounds', 'On');
    expect(engineState()).toBe('running');
    await pick('Sounds', 'Off');
    expect(engineState()).toBe('suspended');
  });

  it('offers no Sounds row and opens nothing where the browser has no Web Audio', async () => {
    Reflect.deleteProperty(globalThis, 'AudioContext');
    localStorage.setItem('gymos.toastSounds', '1');
    const toast = await load();
    expect(group('Sounds')).toBeNull();
    act(() => document.body.click());
    await show(() => toast.error('Failed.'));
    expect(document.body.textContent).toContain('Failed.');
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('reports an audio engine that will not start, and shows the toast', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    isBlocked = true;
    const toast = await load();
    await pick('Sounds', 'On');
    await show(() => toast.success('Saved.'));
    expect(report.mock.calls.map(([words]) => String(words))).toContain(
      'Toast sound: the audio engine did not start',
    );
    expect(tones).toEqual([]);
    expect(document.body.textContent).toContain('Saved.');
    report.mockRestore();
  });

  it('keeps the toast when vibrating throws, and reports it', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vibrate.mockImplementationOnce(() => {
      throw new Error('no motor');
    });
    const toast = await load();
    await show(() => toast.error('Failed.'));
    expect(document.body.textContent).toContain('Failed.');
    expect(report.mock.calls.map(([words]) => String(words))).toContain('Toast vibration failed');
    report.mockRestore();
  });

  it('plays one tone for toasts that arrive together, the most serious one', async () => {
    const toast = await load();
    await pick('Sounds', 'On');
    tones = [];
    await show(() => {
      toast.error('Failed.');
      toast.success('Saved.');
    });
    expect(tones).toEqual([196]);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('shows no Vibration row where the browser or the device cannot buzz', async () => {
    setVibrate(false);
    const toast = await load();
    expect(group('Vibration')).toBeNull();
    expect(group('Sounds')).not.toBeNull();
    await show(() => toast.error('Failed.'));
    act(() => root?.unmount());
    setVibrate(true);
    isCoarse = false;
    await load();
    expect(group('Vibration')).toBeNull();
  });
});
