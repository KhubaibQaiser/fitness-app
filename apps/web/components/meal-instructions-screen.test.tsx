// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, Activity, useEffect, useImperativeHandle, type ReactNode, type Ref } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@gymos/contracts';
import type * as UiKit from '@gymos/ui';
import type * as ApiHooks from '../../../packages/app/src/api';
import type * as Screen from '../../../packages/app/src/features/meal-instructions-deck/meal-instructions-screen';
import type * as Presence from '../../../packages/app/src/features/shell/session-presence';
import type * as Hold from '../../../packages/app/src/glass-deck/gd-dock/gd-dock-hold';
import type * as FailedSaves from '../../../packages/app/src/provider/failed-saves';

type Stay = { button: { onPress: () => void } };
const toasts = vi.hoisted(() => new Map<string, unknown>());
const done = vi.hoisted(() => vi.fn<(words: string) => void>());
vi.mock('@gymos/ui', async (actual) => {
  const real = await actual<typeof UiKit>();
  return {
    ...real,
    stayToast: (toast: { id: string }) => toasts.set(toast.id, toast),
    dismissToast: (id: string) => toasts.delete(id),
    toast: Object.assign((words: string) => real.toast(words), real.toast, { success: done }),
  };
});
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: nav.replace, back: vi.fn() }),
  usePathname: () => '/settings/meal-planner',
}));

const server = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock('@gymos/contracts', async (actual) => {
  const real = await actual<{ api: { me: object } }>();
  return {
    ...real,
    api: {
      ...real.api,
      me: { ...real.api.me, mealInstructions: { get: server.get, put: server.put } },
    },
  };
});

const typed = vi.hoisted((): { html: (value: string) => void } => ({ html: () => undefined }));
const words = (html: string) => html.replace(/<[^>]*>/g, '');
type EditorProps = {
  ref: Ref<object>;
  defaultValue: string;
  placeholderTextColor: string;
  onChangeHtml: (e: { nativeEvent: { value: string } }) => void;
  onChangeText: (e: { nativeEvent: { value: string } }) => void;
};
vi.mock('react-native-enriched-html', () => ({
  EnrichedTextInput: ({
    ref,
    defaultValue,
    placeholderTextColor,
    onChangeHtml,
    onChangeText,
  }: EditorProps) => {
    const now = { html: defaultValue };
    const emit = (value: string) => {
      now.html = value;
      onChangeHtml({ nativeEvent: { value: `<html>${value}</html>` } });
      onChangeText({ nativeEvent: { value: words(value) } });
    };
    typed.html = emit;
    useImperativeHandle(ref, () => ({
      focus: () => document.querySelector<HTMLElement>('[contenteditable]')?.focus(),
      setValue: emit,
      getHTML: () => Promise.resolve(now.html),
    }));
    useEffect(() => emit(defaultValue), []);
    return (
      <div
        contentEditable
        suppressContentEditableWarning
        tabIndex={0}
        data-hint={placeholderTextColor}
      />
    );
  },
}));

let ui: typeof UiKit;
let screen: typeof Screen;
let hold: typeof Hold;
let presence: typeof Presence;
let api: typeof ApiHooks;
let failedSaves: typeof FailedSaves;
let root: Root;
let host: HTMLElement;
let client: QueryClient;

const saved = (version: number, richText: string, over: object = {}) => ({
  instructions: {
    version,
    richText,
    plainText: words(richText),
    changed: true,
    numericClaimWarning: false,
    ...over,
  },
});

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  Element.prototype.animate = vi.fn(() => ({
    finished: Promise.resolve(),
    cancel: () => undefined,
  })) as unknown as typeof Element.prototype.animate;
  Element.prototype.scrollIntoView = vi.fn();
  ui = await import('@gymos/ui');
  hold = await import('../../../packages/app/src/glass-deck/gd-dock/gd-dock-hold');
  presence = await import('../../../packages/app/src/features/shell/session-presence');
  api = await import('../../../packages/app/src/api');
  failedSaves = await import('../../../packages/app/src/provider/failed-saves');
  screen =
    await import('../../../packages/app/src/features/meal-instructions-deck/meal-instructions-screen');
}, 60_000);

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
const Frame = ({ children }: { children: ReactNode }) => (
  <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  </ui.TamaguiProvider>
);
const show = async (mode: 'visible' | 'hidden') => {
  await act(async () => {
    root.render(
      <Frame>
        <Activity mode={mode}>
          <screen.MealInstructionsScreen />
        </Activity>
      </Frame>,
    );
    await Promise.resolve();
  });
  await settle();
  await settle();
};
const open = () => show('visible');
const button = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role=button],button')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent) === name,
  );
const press = async (name: string) => {
  const b = button(name);
  if (b === undefined) throw new Error(`no button ${name}`);
  await act(async () => {
    b.click();
    await Promise.resolve();
  });
  await settle();
};
const type = async (html: string) => {
  await act(async () => {
    typed.html(html);
    await Promise.resolve();
  });
};
const page = () => document.body.textContent;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  toasts.clear();
  done.mockClear();
  document.cookie = 'gymos_hint=9999999999.9999999999';
  client = new QueryClient({
    mutationCache: failedSaves.createFailedSaves(vi.fn()).mutationCache,
    defaultOptions: { queries: { retry: false } },
  });
  server.get.mockReset().mockResolvedValue(saved(3, '<p>Warm tone.</p>'));
  server.put.mockReset();
  nav.replace.mockReset();
});
afterEach(async () => {
  await act(async () => {
    root.unmount();
    await Promise.resolve();
  });
  host.remove();
  onlineManager.setOnline(true);
  vi.restoreAllMocks();
});

describe('the meal naming instructions', () => {
  it('has no Save before the saved text has loaded', async () => {
    server.get.mockReturnValue(new Promise(() => undefined));
    await open();
    expect(document.querySelector('[aria-busy=true]')).not.toBeNull();
    expect(button('Save')).toBeUndefined();
    expect(document.querySelector('[contenteditable]')).toBeNull();
    expect(server.put).not.toHaveBeenCalled();
  });

  it('shows no Save when the load failed, and loads on Try again', async () => {
    server.get.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await open();
    expect(page()).toContain('Could not load your instructions');
    expect(button('Save')).toBeUndefined();
    const note = document.querySelector('.gd-meal [role=alert]');
    expect(note?.textContent).toContain('Try again');
    expect(note?.closest('.col')).toBeNull();
    expect(document.querySelector('.pane')).toBeNull();
    await press('Try again');
    await settle();
    expect(page()).toContain('Version 3');
    expect(button('Save')).toBeDefined();
  });

  it('moves focus to the title while it loads again', async () => {
    server.get
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockReturnValueOnce(new Promise(() => undefined));
    await open();
    button('Try again')?.focus();
    await press('Try again');
    expect(button('Try again')).toBeUndefined();
    expect(document.activeElement?.tagName).toBe('H1');
  });

  it('gives its example text the shared placeholder colour (O613)', async () => {
    server.get.mockResolvedValue(saved(1, ''));
    await open();
    expect(host.querySelector('[contenteditable]')?.getAttribute('data-hint')).toBe(
      'var(--gd-placeholder)',
    );
  });

  it('puts focus in the field on a desktop return visit with unsaved text', async () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1440);
    window.dispatchEvent(new Event('resize'));
    await open();
    expect(document.activeElement?.hasAttribute('contenteditable')).toBe(true);
    await type('<p>Mine.</p>');
    await show('hidden');
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    await show('visible');
    expect(document.activeElement).toBe(document.querySelector('[contenteditable]'));
  });

  it('says when the text is used after a save that follows a lost answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    server.put.mockResolvedValue(saved(4, '<p>Mine.</p>', { changed: false }));
    await press('Try again');
    expect(page()).toContain('next generated plan');
    expect(page()).not.toContain('Nothing in the wording changed');
    await type('<p><b>Mine.</b></p>');
    await vi.waitFor(() => expect(button('Save')).toBeDefined(), 3000);
    await settle();
    server.put.mockResolvedValue(saved(5, '<p><b>Mine.</b></p>', { changed: false }));
    await press('Save');
    expect(page()).toContain('Nothing in the wording changed');
  });

  it('takes a saved text equal to the field as its own', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(4, '<p>Mine.</p>'));
      await Promise.resolve();
    });
    await settle();
    expect(page()).not.toContain('A newer saved version exists');
    expect(page()).not.toContain('Not confirmed');
    expect(page()).not.toContain('Unsaved changes');
    expect(page()).toContain('Version 4');
    expect(page()).toContain('next generated plan');
    expect(document.querySelector('p[aria-live=polite]')?.textContent).toBe('Saved.');
  });

  it('knows its own save when more was typed after the lost answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    await type('<p>Mine. More.</p>');
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(4, '<p>Mine.</p>'));
      await Promise.resolve();
    });
    await settle();
    expect(page()).toContain('Version 4');
    expect(page()).not.toContain('A newer saved version exists');
    expect(page()).toContain('Unsaved changes');
    server.put.mockResolvedValue(saved(5, '<p>Mine. More.</p>'));
    await press('Save');
    expect(server.put).toHaveBeenLastCalledWith('<p>Mine. More.</p>');
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(6, '<p>Theirs.</p>'));
      await Promise.resolve();
    });
    await settle();
    expect(page()).toContain('Version 6');
  });

  it('still says when someone else saved after a lost answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(4, '<p>Theirs.</p>'));
      await Promise.resolve();
    });
    await settle();
    expect(page()).toContain('A newer saved version exists');
  });

  it('knows its own save on a return visit', async () => {
    let answer: (value: object) => void = () => undefined;
    server.put.mockReturnValue(new Promise((done) => (answer = done)));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    await show('hidden');
    server.get.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    await act(async () => {
      answer(saved(4, '<p>Mine.</p>'));
      await Promise.resolve();
    });
    await show('visible');
    expect(page()).toContain('Version 4');
    expect(page()).not.toContain('A newer saved version exists');
    expect(page()).not.toContain('Unsaved changes');
  });

  it('sends nothing when nothing changed', async () => {
    await open();
    await press('Save');
    expect(server.put).not.toHaveBeenCalled();
  });

  it('saves the formatted text and says when it is used', async () => {
    server.put.mockResolvedValue(
      saved(4, '<p><b>Short</b> names.</p>', { numericClaimWarning: true }),
    );
    await open();
    await type('<p><b>Short</b> names.</p>');
    expect(page()).toContain('Unsaved changes');
    await press('Save');
    expect(server.put).toHaveBeenCalledWith('<p><b>Short</b> names.</p>');
    expect(page()).toContain('Version 4');
    expect(page()).toContain('Your instructions mention numbers');
    expect(page()).toContain('next generated plan');
    await type('<p>Other</p>');
    expect(page()).not.toContain('next generated plan');
  });

  it('refuses over 2,000 characters without a request', async () => {
    await open();
    await type(`<p>${'a'.repeat(2038)}</p>`);
    expect(page()).toContain('2,000 characters at most. Remove 38.');
    await press('Save');
    expect(server.put).not.toHaveBeenCalled();
    expect(document.activeElement?.hasAttribute('contenteditable')).toBe(true);
  });

  it('keeps the text after a lost answer and focuses Try again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValue(new TypeError('Failed to fetch'));
    await open();
    await type('<p>Kept.</p>');
    await press('Save');
    expect(page()).toContain('Not confirmed');
    expect(page()).toContain('The instructions may not be saved.');
    expect(page()).toContain('The server didn’t answer. Everything you wrote is still here.');
    expect(document.activeElement).toBe(button('Try again'));
    await press('Try again');
    expect(server.put).toHaveBeenCalledTimes(2);
  });

  it('shows the server’s words for a refused text and goes back to the field', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValue(new ApiError(422, 'INSTRUCTIONS_REFUSED', 'Take that out.'));
    await open();
    await type('<p>Refused.</p>');
    await press('Save');
    expect(page()).toContain('Take that out.');
    expect(document.activeElement?.hasAttribute('contenteditable')).toBe(true);
  });

  it('fails at once while offline', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    await type('<p>Offline.</p>');
    onlineManager.setOnline(false);
    await press('Save');
    expect(server.put).not.toHaveBeenCalled();
    expect(page()).toContain('The instructions weren’t saved.');
    expect(page()).toContain('The connection dropped.');
    expect(page()).toContain('Not saved');
  });

  it('knows its own save of a cleared field after a lost answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValue(new TypeError('Failed to fetch'));
    await open();
    await type('<br>');
    server.get.mockResolvedValue(saved(4, ''));
    await press('Save');
    expect(server.put).toHaveBeenCalledWith('<br>');
    expect(page()).toContain('Version 4');
    expect(page()).not.toContain('A newer saved version exists');
    expect(page()).not.toContain('Not confirmed');
    expect(page()).not.toContain('Unsaved changes');
    expect(page()).toContain('next generated plan');
  });

  it('knows its own save of a cleared field when more was typed since', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValue(new TypeError('Failed to fetch'));
    await open();
    await type('<br>');
    await press('Save');
    await type('<p>New.</p>');
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(4, ''));
      await Promise.resolve();
    });
    await settle();
    expect(page()).toContain('Version 4');
    expect(page()).not.toContain('A newer saved version exists');
    expect(page()).toContain('Unsaved changes');
  });

  it('still says when someone else cleared the text', async () => {
    await open();
    await type('<p>Mine.</p>');
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(4, ''));
      await Promise.resolve();
    });
    await settle();
    expect(page()).toContain('A newer saved version exists');
  });

  it('stays unsure on tries that say nothing, until the text changes', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValueOnce(new ApiError(503, 'UNAVAILABLE', 'Unavailable'));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    const unsure = () => {
      expect(page()).toContain('Not confirmed');
      expect(page()).toContain('The instructions may not be saved.');
      expect(page()).toContain('Something went wrong on the server.');
      expect(page()).not.toContain('weren’t saved');
    };
    unsure();
    server.put.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'Slow down'));
    await press('Try again');
    expect(server.put).toHaveBeenCalledTimes(2);
    unsure();
    onlineManager.setOnline(false);
    await press('Try again');
    expect(server.put).toHaveBeenCalledTimes(2);
    unsure();
    onlineManager.setOnline(true);
    await type('<p>Mine now.</p>');
    expect(page()).toContain('Unsaved changes');
    expect(page()).not.toContain('may not be saved');
    await press('Save');
    expect(page()).toContain('Not saved');
    expect(page()).toContain('The instructions weren’t saved.');
  });

  it('is unsure again when the lost text comes back after an edit', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Internal error'));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    await type('<p>Mine. More.</p>');
    await type('<p>Mine.</p>');
    server.put.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'Slow down'));
    await press('Save');
    expect(server.put).toHaveBeenCalledTimes(2);
    expect(page()).toContain('Not confirmed');
    expect(page()).toContain('The instructions may not be saved.');
    expect(page()).toContain('Something went wrong on the server.');
    expect(page()).not.toContain('weren’t saved');
  });

  it('sends the last saved text while another text may be stored', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Internal error'));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    await type('<p>Warm tone.</p>');
    server.put.mockResolvedValue(saved(5, '<p>Warm tone.</p>'));
    server.get.mockResolvedValue(saved(5, '<p>Warm tone.</p>'));
    await press('Save');
    expect(server.put).toHaveBeenCalledTimes(2);
    expect(server.put).toHaveBeenLastCalledWith('<p>Warm tone.</p>');
    expect(page()).toContain('Version 5');
    await vi.waitFor(() => expect(button('Save')).toBeDefined(), 3000);
    await settle();
    await press('Save');
    expect(server.put).toHaveBeenCalledTimes(3);
  });

  it('stays sure about a text that only got clear answers', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'Slow down'));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    await type('<p>Mine. More.</p>');
    await type('<p>Mine.</p>');
    await press('Save');
    expect(page()).toContain('The instructions weren’t saved.');
    await type('<p>Warm tone.</p>');
    await press('Save');
    expect(server.put).toHaveBeenCalledTimes(2);
  });

  const lose = () =>
    server.put.mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Internal error'));
  const read = async (version: number, html: string) => {
    server.get.mockResolvedValue(saved(version, html));
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(version, html));
      await Promise.resolve();
    });
    await settle();
  };

  it('keeps the coach’s choice when a read brings an earlier lost text', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    await type('<p>Mine.</p>');
    lose();
    await press('Save');
    await type('<p>Warm tone.</p>');
    lose();
    await press('Save');
    await read(4, '<p>Mine.</p>');
    expect(page()).toContain('Version 4');
    expect(page()).toContain('The instructions may not be saved.');
    expect(page()).not.toContain('A newer saved version exists');
    server.put.mockResolvedValue(saved(5, '<p>Warm tone.</p>'));
    await press('Try again');
    expect(server.put).toHaveBeenLastCalledWith('<p>Warm tone.</p>');
    expect(page()).toContain('Version 5');
  });

  it('keeps the text of a failed save when another device saves, also when it is the last saved text', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    await type('<p>Mine.</p>');
    lose();
    await press('Save');
    await type('<p>Warm tone.</p>');
    lose();
    await press('Save');
    await read(4, '<p>Theirs.</p>');
    expect(page()).toContain('A newer saved version exists');
    expect(page()).toContain('The instructions may not be saved.');
    server.put.mockResolvedValue(saved(5, '<p>Warm tone.</p>'));
    await press('Try again');
    expect(server.put).toHaveBeenLastCalledWith('<p>Warm tone.</p>');
    expect(page()).toContain('Version 5');
    expect(page()).not.toContain('A newer saved version exists');
  });

  it.each<[string, () => Promise<void>]>([
    [
      'the coach left the page and came back',
      async () => {
        await show('hidden');
        await show('visible');
      },
    ],
    [
      'the coach typed something else and then the same text again',
      async () => {
        await type('<p>Other.</p>');
        await type('<p>Warm tone.</p>');
      },
    ],
  ])(
    'keeps a text with no answer that equals the last saved one, after %s',
    async (_name, then) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      await open();
      await type('<p>Mine.</p>');
      lose();
      await press('Save');
      await type('<p>Warm tone.</p>');
      lose();
      await press('Save');
      await then();
      await read(4, '<p>Theirs.</p>');
      expect(page()).toContain('A newer saved version exists');
      server.put.mockResolvedValue(saved(5, '<p>Warm tone.</p>'));
      await press('Save');
      expect(server.put).toHaveBeenLastCalledWith('<p>Warm tone.</p>');
      expect(page()).toContain('Version 5');
    },
  );

  it('turns to saved when the last saved text was sent again and is found', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    await type('<p>Mine.</p>');
    lose();
    await press('Save');
    await type('<p>Warm tone.</p>');
    lose();
    await press('Save');
    await read(5, '<p>Warm tone.</p>');
    expect(page()).toContain('Version 5');
    expect(page()).toContain('next generated plan');
    expect(page()).not.toContain('Not confirmed');
  });

  it('stays unsure about a lost text when another lost one is found', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    await type('<p>One.</p>');
    lose();
    await press('Save');
    await type('<p>Two.</p>');
    lose();
    await press('Save');
    await read(4, '<p>One.</p>');
    server.put.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'Slow down'));
    await press('Try again');
    expect(server.put).toHaveBeenLastCalledWith('<p>Two.</p>');
    expect(page()).toContain('The instructions may not be saved.');
    expect(page()).not.toContain('weren’t saved');
  });

  it('stays unsure about a lost text after another device saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    await type('<p>Mine.</p>');
    lose();
    await press('Save');
    await type('<p>Warm tone.</p>');
    await read(4, '<p>Theirs.</p>');
    expect(page()).toContain('Version 4');
    await type('<p>Mine.</p>');
    server.put.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'Slow down'));
    await press('Save');
    expect(page()).toContain('The instructions may not be saved.');
    expect(page()).not.toContain('weren’t saved');
  });

  it('says nothing about a save when the same text comes with a newer version', async () => {
    await open();
    await read(4, '<p>Warm tone.</p>');
    expect(page()).toContain('Version 4');
    expect(page()).not.toContain('next generated plan');
    expect(page()).not.toContain('Unsaved changes');
  });

  it('turns to saved when the read after a lost answer finds the text', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValue(new TypeError('Failed to fetch'));
    await open();
    await type('<p>Mine.</p>');
    server.get.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    await press('Save');
    expect(page()).toContain('Version 4');
    expect(page()).toContain('next generated plan');
    expect(page()).not.toContain('Not confirmed');
    expect(page()).not.toContain('may not be saved');
  });

  it('never puts a newer saved version over unsaved text', async () => {
    await open();
    await type('<p>Mine.</p>');
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(4, '<p>Theirs.</p>'));
      await Promise.resolve();
    });
    await settle();
    expect(page()).toContain('A newer saved version exists');
    server.put.mockResolvedValue(saved(5, '<p>Mine.</p>'));
    await press('Save');
    expect(server.put).toHaveBeenCalledWith('<p>Mine.</p>');
    expect(page()).not.toContain('A newer saved version exists');
  });

  const noMoreReads = () => server.get.mockReturnValue(new Promise(() => undefined));
  const holdRead = () => {
    const held = { arrive: (_: object) => undefined as unknown };
    server.get.mockReturnValueOnce(new Promise((done) => (held.arrive = done)));
    act(() => void client.refetchQueries({ queryKey: api.qk.mealInstructions }));
    return held;
  };
  const arrive = async (held: { arrive: (value: object) => unknown }, value: object) => {
    await act(async () => {
      held.arrive(value);
      await Promise.resolve();
    });
    await settle();
  };
  const cached = () =>
    client.getQueryData<ReturnType<typeof saved>>(api.qk.mealInstructions)?.instructions.version;

  it('keeps the saved text when a read from before the save arrives after it', async () => {
    await open();
    noMoreReads();
    const held = holdRead();
    await type('<p>Mine.</p>');
    server.put.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    await press('Save');
    await arrive(held, saved(3, '<p>Warm tone.</p>'));
    expect(page()).toContain('Version 4');
    expect(cached()).toBe(4);
  });

  it('keeps the saved text when a read from during the save arrives after it', async () => {
    let answer: (value: object) => void = () => undefined;
    server.put.mockReturnValue(new Promise((done) => (answer = done)));
    await open();
    noMoreReads();
    await type('<p>Mine.</p>');
    await press('Save');
    const held = holdRead();
    act(() => answer(saved(4, '<p>Mine.</p>')));
    await settle();
    await arrive(held, saved(3, '<p>Warm tone.</p>'));
    expect(page()).toContain('Version 4');
    expect(cached()).toBe(4);
  });

  it('keeps a later version that was read while the save had no answer yet', async () => {
    let answer: (value: object) => void = () => undefined;
    server.put.mockReturnValue(new Promise((done) => (answer = done)));
    await open();
    noMoreReads();
    await type('<p>Mine.</p>');
    await press('Save');
    await arrive(holdRead(), saved(5, '<p>Theirs.</p>'));
    act(() => answer(saved(4, '<p>Mine.</p>')));
    await settle();
    expect(cached()).toBe(5);
    expect(page()).toContain('Version 5');
  });

  it('never says an old text is saved when its read arrives late', async () => {
    await open();
    const held = holdRead();
    await type('<p>Mine.</p>');
    server.put.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    await press('Save');
    await type('<p>Warm tone.</p>');
    await arrive(held, saved(3, '<p>Warm tone.</p>'));
    expect(page()).toContain('Unsaved changes');
    expect(page()).not.toContain('next generated plan');
  });

  it('shows a newer version after a failed save that stopped a read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    holdRead();
    await type('<p>Mine.</p>');
    server.get.mockResolvedValue(saved(4, '<p>Theirs.</p>'));
    server.put.mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Something went wrong.'));
    await press('Save');
    expect(page()).toContain('A newer saved version exists');
    server.put.mockResolvedValue(saved(5, '<p>Mine.</p>'));
    await press('Try again');
    expect(server.put).toHaveBeenLastCalledWith('<p>Mine.</p>');
  });

  it('says a save got no answer before the next read has an answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    const reads = server.get.mock.calls.length;
    await type('<p>Mine.</p>');
    noMoreReads();
    server.put.mockRejectedValue(new TypeError('Failed to fetch'));
    await press('Save');
    expect(server.get).toHaveBeenCalledTimes(reads + 1);
    expect(page()).toContain('Not confirmed');
    expect(button('Try again')).toBeDefined();
  });

  it('stays saved while it reads again, then shows a newer version', async () => {
    await open();
    await type('<p>Mine.</p>');
    const next = { arrive: (_: object) => undefined as unknown };
    server.get.mockReturnValue(new Promise((done) => (next.arrive = done)));
    server.put.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    await press('Save');
    expect(page()).toContain('Version 4');
    expect(page()).toContain('next generated plan');
    expect(page()).not.toContain('Unsaved changes');
    await arrive(next, saved(5, '<p>Theirs.</p>'));
    expect(page()).toContain('Version 5');
    expect(page()).not.toContain('Unsaved changes');
  });

  it('takes no version older than the one on the page', async () => {
    await open();
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(2, '<p>Older.</p>'));
      await Promise.resolve();
    });
    await settle();
    expect(page()).toContain('Version 3');
  });

  it('shows a newer saved version when nothing is unsaved', async () => {
    await open();
    await act(async () => {
      client.setQueryData(api.qk.mealInstructions, saved(4, '<p>Theirs.</p>'));
      await Promise.resolve();
    });
    await settle();
    expect(page()).toContain('Version 4');
    expect(page()).not.toContain('Unsaved changes');
  });

  it('asks before unsaved text is left, by Cancel and by the dock', async () => {
    await open();
    await type('<p>Mine.</p>');
    await press('Cancel');
    expect(document.querySelector('[role=alertdialog]')?.textContent).toContain('Discard changes?');
    expect(nav.replace).not.toHaveBeenCalled();
    await press('Keep editing');
    const away = vi.fn();
    act(() => {
      expect(hold.gdDockHeld(away)).toBe(true);
    });
    await settle();
    await press('Discard');
    expect(away).toHaveBeenCalledOnce();
  });

  const saveSlowly = async () => {
    const answer: Record<'ok' | 'fail', () => void> = { ok: vi.fn(), fail: vi.fn() };
    server.put.mockReturnValue(
      new Promise((done, fail) => {
        answer.ok = () => done(saved(4, '<p>Mine.</p>'));
        answer.fail = () => fail(new TypeError('Failed to fetch'));
      }),
    );
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    return answer;
  };
  const settleWith = async (answer: () => void) => {
    act(answer);
    await settle();
  };

  it('turns Cancel off while a save runs and on again after the answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const answer = await saveSlowly();
    expect(button('Cancel')?.getAttribute('aria-disabled')).toBe('true');
    await press('Cancel');
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
    expect(nav.replace).not.toHaveBeenCalled();
    await settleWith(answer.fail);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(button('Cancel')?.getAttribute('aria-disabled')).not.toBe('true');
    await press('Cancel');
    expect(document.querySelector('[role=alertdialog]')).not.toBeNull();
  });

  it('holds a dock press until the save is done, then goes there', async () => {
    const answer = await saveSlowly();
    const away = vi.fn();
    act(() => {
      expect(hold.gdDockHeld(away)).toBe(true);
    });
    await settle();
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
    expect(away).not.toHaveBeenCalled();
    await settleWith(answer.ok);
    expect(away).toHaveBeenCalledOnce();
    expect(hold.gdDockHeld(vi.fn())).toBe(false);
  });

  it('stays with the text when the save that a dock press waits for fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const answer = await saveSlowly();
    const away = vi.fn();
    act(() => {
      expect(hold.gdDockHeld(away)).toBe(true);
    });
    await settleWith(answer.fail);
    expect(page()).toContain('Not confirmed');
    server.put.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    await press('Try again');
    expect(page()).toContain('Version 4');
    expect(away).not.toHaveBeenCalled();
  });

  it('holds the way back to Account until the save is done', async () => {
    const answer = await saveSlowly();
    await press('Back to Account');
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
    expect(nav.replace).not.toHaveBeenCalled();
    await settleWith(answer.ok);
    expect(nav.replace).toHaveBeenCalledWith('/settings', expect.anything());
  });

  it('leaves at once when nothing is unsaved', async () => {
    await open();
    await press('Cancel');
    expect(nav.replace).toHaveBeenCalledWith('/settings', expect.anything());
    expect(hold.gdDockHeld(vi.fn())).toBe(false);
  });

  it('draws a new field on a return visit, with the unsaved text kept', async () => {
    await open();
    await type('<p>Mine.</p>');
    const first = document.querySelector('[contenteditable]');
    await show('hidden');
    await show('visible');
    expect(document.querySelector('[contenteditable]')).not.toBe(first);
    expect(page()).toContain('Unsaved changes');
    server.put.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    await press('Save');
    expect(server.put).toHaveBeenCalledWith('<p>Mine.</p>');
  });

  it('forgets text the coach discarded', async () => {
    await open();
    await type('<p>Mine.</p>');
    await press('Cancel');
    await press('Discard');
    await show('hidden');
    await show('visible');
    expect(page()).not.toContain('Unsaved changes');
  });

  it('forgets unsaved text after a sign-out', async () => {
    await open();
    await type('<p>Mine.</p>');
    act(() => presence.setSessionPresence(false));
    await show('hidden');
    act(() => presence.setSessionPresence(true));
    await show('visible');
    expect(page()).not.toContain('Unsaved changes');
  });

  const comeBack = async () => {
    await show('hidden');
    await show('visible');
  };
  const loseMine = async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    await type('<p>Mine.</p>');
    lose();
    await press('Save');
  };
  const refuseMine = async () => {
    await type('<p>Mine.</p>');
    server.put.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'Slow down'));
    await press('Save');
  };

  const asked = () => document.querySelector('[role=alertdialog]')?.textContent;

  it('asks to leave before a save is confirmed, by Cancel and by the dock', async () => {
    await loseMine();
    await press('Cancel');
    expect(asked()).toContain("Leave before it's confirmed?");
    expect(asked()).toContain('The instructions may not be saved.');
    expect(asked()).not.toContain('Discard');
    expect(nav.replace).not.toHaveBeenCalled();
    await press('Stay here');
    expect(page()).toContain('Not confirmed');
    const away = vi.fn();
    act(() => {
      expect(hold.gdDockHeld(away)).toBe(true);
    });
    await settle();
    await press('Leave');
    expect(away).toHaveBeenCalledOnce();
  });

  it('asks to discard an edit that follows a lost save', async () => {
    await loseMine();
    await type('<p>Mine. More.</p>');
    await press('Cancel');
    expect(asked()).toContain('Discard changes?');
    await press('Keep editing');
    await type('<p>Mine.</p>');
    await press('Cancel');
    expect(asked()).toContain("Leave before it's confirmed?");
  });

  it('asks to discard new text on a return visit after a lost save', async () => {
    await loseMine();
    await press('Cancel');
    await press('Leave');
    await comeBack();
    await type('<p>Other.</p>');
    await press('Cancel');
    expect(asked()).toContain('Discard changes?');
  });

  it('asks to discard new text after another text was saved', async () => {
    await loseMine();
    await type('<p>Other.</p>');
    server.put.mockResolvedValue(saved(4, '<p>Other.</p>'));
    server.get.mockResolvedValue(saved(4, '<p>Other.</p>'));
    await press('Save');
    await type('<p>Third.</p>');
    await press('Cancel');
    expect(asked()).toContain('Discard changes?');
  });

  it('asks to discard after a save that was clearly refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();
    await refuseMine();
    await press('Cancel');
    expect(asked()).toContain('Discard changes?');
    expect(asked()).toContain('Your changes to the instructions will not be saved.');
  });

  it('takes the question away when a read finds the text while it asks', async () => {
    await loseMine();
    await press('Cancel');
    expect(asked()).toContain("Leave before it's confirmed?");
    await read(4, '<p>Mine.</p>');
    await settle();
    expect(page()).not.toContain('Discard changes?');
    await vi.waitFor(() => expect(asked()).toBeUndefined(), 3000);
    expect(nav.replace).not.toHaveBeenCalled();
    await type('<p>Other.</p>');
    await settle();
    expect(asked()).toBeUndefined();
  });

  it('stays unsure about a lost text after a return visit', async () => {
    await loseMine();
    await comeBack();
    await refuseMine();
    expect(page()).toContain('The instructions may not be saved.');
    expect(page()).not.toContain('weren’t saved');
  });

  it('still sends the last saved text after a return visit', async () => {
    await loseMine();
    await type('<p>Warm tone.</p>');
    await comeBack();
    expect(page()).not.toContain('Unsaved changes');
    server.put.mockResolvedValue(saved(5, '<p>Warm tone.</p>'));
    await press('Save');
    expect(server.put).toHaveBeenCalledTimes(2);
    expect(server.put).toHaveBeenLastCalledWith('<p>Warm tone.</p>');
  });

  it('keeps the last saved text after a return visit when a read finds the lost one', async () => {
    await loseMine();
    await type('<p>Warm tone.</p>');
    await comeBack();
    await read(4, '<p>Mine.</p>');
    expect(page()).toContain('Version 4');
    expect(page()).toContain('Unsaved changes');
    server.put.mockResolvedValue(saved(5, '<p>Warm tone.</p>'));
    await press('Save');
    expect(server.put).toHaveBeenLastCalledWith('<p>Warm tone.</p>');
  });

  it('stays unsure about a lost text after Leave', async () => {
    await loseMine();
    await press('Cancel');
    await press('Leave');
    await comeBack();
    expect(page()).not.toContain('Unsaved changes');
    await refuseMine();
    expect(page()).toContain('The instructions may not be saved.');
    expect(page()).not.toContain('weren’t saved');
  });

  it('shows a lost text that is found after Leave as the saved one', async () => {
    await loseMine();
    await press('Cancel');
    await press('Leave');
    await comeBack();
    await read(4, '<p>Mine.</p>');
    expect(page()).toContain('Version 4');
    expect(page()).not.toContain('Unsaved changes');
    await press('Save');
    expect(server.put).toHaveBeenCalledTimes(1);
  });

  it('stays unsure about a lost text after another text was saved', async () => {
    await loseMine();
    await type('<p>Other.</p>');
    server.put.mockResolvedValue(saved(4, '<p>Other.</p>'));
    server.get.mockResolvedValue(saved(4, '<p>Other.</p>'));
    await press('Save');
    await comeBack();
    await refuseMine();
    expect(page()).toContain('The instructions may not be saved.');
    expect(page()).not.toContain('weren’t saved');
  });

  it('is sure about a lost text again once that text was saved', async () => {
    await loseMine();
    server.put.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    server.get.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    await press('Try again');
    await read(5, '<p>Theirs.</p>');
    await vi.waitFor(() => expect(button('Save')).toBeDefined(), 3000);
    await refuseMine();
    expect(page()).toContain('weren’t saved');
    expect(page()).not.toContain('may not be saved');
  });

  it('keeps the saved text as unsaved when a lost one arrives after it', async () => {
    await loseMine();
    await type('<p>Other.</p>');
    server.put.mockResolvedValue(saved(4, '<p>Other.</p>'));
    server.get.mockResolvedValue(saved(4, '<p>Other.</p>'));
    await press('Save');
    expect(page()).toContain('next generated plan');
    await read(5, '<p>Mine.</p>');
    expect(page()).toContain('Version 5');
    expect(page()).toContain('Unsaved changes');
    expect(page()).not.toContain('next generated plan');
    await vi.waitFor(() => expect(button('Save')).toBeDefined(), 3000);
    await settle();
    server.put.mockResolvedValue(saved(6, '<p>Other.</p>'));
    await press('Save');
    expect(server.put).toHaveBeenCalledTimes(3);
    expect(server.put).toHaveBeenLastCalledWith('<p>Other.</p>');
  });

  it('keeps a text saved after Leave when a lost one arrives after it', async () => {
    await loseMine();
    await press('Cancel');
    await press('Leave');
    await comeBack();
    server.put.mockResolvedValue(saved(4, '<p>Warm tone.</p>'));
    server.get.mockResolvedValue(saved(4, '<p>Warm tone.</p>'));
    await press('Save');
    await read(5, '<p>Mine.</p>');
    expect(page()).toContain('Unsaved changes');
  });

  it('forgets a lost text after a sign-out', async () => {
    await loseMine();
    act(() => presence.setSessionPresence(false));
    await show('hidden');
    act(() => presence.setSessionPresence(true));
    await show('visible');
    await refuseMine();
    expect(page()).toContain('weren’t saved');
    expect(page()).not.toContain('may not be saved');
  });

  it('forgets a lost text on a return visit once it was found', async () => {
    await loseMine();
    await read(4, '<p>Mine.</p>');
    await read(5, '<p>Theirs.</p>');
    await comeBack();
    await refuseMine();
    expect(page()).toContain('weren’t saved');
    expect(page()).not.toContain('may not be saved');
  });

  it('moves between the tools with the arrow keys, one tab stop', async () => {
    await open();
    const tools = [...document.querySelectorAll<HTMLElement>('[role=toolbar] button')];
    expect(tools.map((t) => t.tabIndex)).toEqual([0, -1, -1, -1]);
    act(() => {
      tools[0]?.focus();
      tools[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(document.activeElement).toBe(tools[3]);
    expect(tools.map((t) => t.tabIndex)).toEqual([-1, -1, -1, 0]);
  });
});

describe('a save that fails after the coach has left the instructions', () => {
  const leaveAndFail = async (cause: Error) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let fail: (error: Error) => void = () => undefined;
    server.put.mockReturnValueOnce(new Promise((_done, no) => (fail = no)));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    await show('hidden');
    await act(async () => {
      fail(cause);
      await Promise.resolve();
    });
    await settle();
  };
  const toast = () => [...toasts.values()][0] as Stay | undefined;

  it.each([
    [429, 'error', "The instructions weren't saved.", 'Try again'],
    [409, 'error', "The instructions weren't saved.", 'Open instructions'],
    [500, 'warning', 'The instructions may not be saved.', 'Open instructions'],
  ])('says it in a toast after a %i', async (status, kind, message, label) => {
    await leaveAndFail(new ApiError(status, 'X', 'x'));
    expect(toast()).toMatchObject({ kind, message, button: { label } });
    await show('visible');
    expect(document.querySelector('[contenteditable]')).not.toBeNull();
    expect(page()).toContain('Unsaved changes');
  });

  it('sends the same text again from the toast and says it is saved', async () => {
    await leaveAndFail(new ApiError(429, 'X', 'x'));
    server.put.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    server.get.mockResolvedValue(saved(4, '<p>Mine.</p>'));
    await act(async () => {
      toast()?.button.onPress();
      await Promise.resolve();
    });
    await settle();
    expect(server.put).toHaveBeenLastCalledWith('<p>Mine.</p>');
    expect(done).toHaveBeenCalledWith('Saved');
    await show('visible');
    expect(page()).toContain('Version 4');
    expect(page()).not.toContain('Unsaved changes');
  });

  it('stays quiet while the coach is on the page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.put.mockRejectedValue(new ApiError(429, 'X', 'x'));
    await open();
    await type('<p>Mine.</p>');
    await press('Save');
    expect(toasts.size).toBe(0);
  });
});
