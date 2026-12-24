import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../../glass-deck/fake-react-test-runtime';
import type { AuthView } from '../auth-copy';
import type * as Turnstile from './turnstile';

type Mocks = {
  config: { turnstileSiteKey?: string };
  fresh: { turnstileSiteKey?: string };
  ask: Mock<typeof Turnstile.askTurnstile>;
};
const mocks = vi.hoisted((): Mocks => ({ config: {}, fresh: {}, ask: vi.fn() }));
vi.mock(
  'react',
  async () => (await import('../../../glass-deck/fake-react-test-runtime')).fakeReact,
);
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    query: (options: { fresh?: true }) =>
      Promise.resolve(options.fresh === true ? mocks.fresh : mocks.config),
  }),
}));
vi.mock('../../../api', () => ({
  publicConfigQueryOptions: () => ({}),
  freshPublicConfigQueryOptions: () => ({ fresh: true }),
}));
vi.mock('./turnstile', () => ({ askTurnstile: mocks.ask }));
const box = new EventTarget();
vi.stubGlobal('HTMLElement', EventTarget);

const { useHumanCheck } = await import('./use-human-check');
const onBox = vi.fn();
const draw = (view: AuthView = 'reset') => {
  const check = render(() => useHumanCheck(view, onBox));
  Object.assign(check.slot, { current: box });
  commit();
  return check;
};
const signals = () => mocks.ask.mock.calls.map(([options]) => options.signal.aborted);

beforeEach(() => {
  resetRuntime();
  onBox.mockReset();
  mocks.fresh = {};
  mocks.config = { turnstileSiteKey: 'site-key' };
  mocks.ask.mockReset().mockReturnValue(new Promise(() => undefined));
});

describe('useHumanCheck', () => {
  it('asks nothing where the check is off', async () => {
    mocks.config = {};
    expect(await draw().ask('forgot')).toBeUndefined();
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it('gives the token, and says when a person has to act', async () => {
    mocks.ask.mockImplementation(({ onShown }) => {
      onShown('flexible', false);
      return Promise.resolve('token');
    });
    expect(await draw().ask('forgot')).toBe('token');
    expect(mocks.ask).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ siteKey: 'site-key', action: 'forgot' }),
    );
    expect(onBox).toHaveBeenCalledExactlyOnceWith({ shown: true, heldFocus: false });
    expect(draw().shown).toBe('flexible');
  });

  it('reads the settings once more when the server wants the check and there was no key', async () => {
    mocks.config = {};
    mocks.fresh = { turnstileSiteKey: 'new-key' };
    mocks.ask.mockResolvedValue('token');
    expect(await draw().ask('forgot', true)).toBe('token');
    expect(mocks.ask).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ siteKey: 'new-key' }),
    );
  });

  it('stops when the coach moves to another form', async () => {
    void draw('reset').ask('forgot');
    await vi.waitFor(() => expect(signals()).toEqual([false]));
    draw('signin');
    expect(signals()).toEqual([true]);
  });

  it('stops when the screen goes away', async () => {
    void draw().ask('forgot');
    await vi.waitFor(() => expect(signals()).toEqual([false]));
    unmount();
    expect(signals()).toEqual([true]);
  });

  it('a new ask replaces one still waiting', async () => {
    const check = draw();
    void check.ask('forgot');
    await vi.waitFor(() => expect(signals()).toEqual([false]));
    void check.ask('signin');
    await vi.waitFor(() => expect(signals()).toEqual([true, false]));
  });
});
