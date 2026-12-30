import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GD_SEARCH } from '../../../../ui/src/glass-deck/gd-search-spec';
import { fakeReact, render, resetRuntime } from '../fake-react-test-runtime';

const mocks = vi.hoisted(() => ({
  width: { value: 390 },
  focus: vi.fn(),
}));

vi.mock('react', async () => (await import('../fake-react-test-runtime')).fakeReact);
vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: mocks.width.value }) }));
vi.mock('@gymos/ui', () => ({ GD_SEARCH }));
vi.mock('../use-gd-form-colors', () => ({ useGdFormColors: () => ({ reduced: false }) }));
vi.mock('../gd-text', () => ({ gdText: () => ({}) }));
vi.mock('../use-gd-forwarded-ref', () => ({
  useGdForwardedRef: () => fakeReact.useRef({ focus: mocks.focus }),
}));

beforeEach(() => {
  resetRuntime();
  mocks.width.value = 390;
  mocks.focus.mockReset();
});

const setup = async (value: string, onChangeText = vi.fn()) => {
  const { useGdSearchWell } = await import('./use-gd-search-well');
  return { onChangeText, read: () => render(() => useGdSearchWell({ value, onChangeText })) };
};

describe('the search well (9.17)', () => {
  it('clearing empties the field and keeps the focus in it', async () => {
    const { read, onChangeText } = await setup('anna');
    const w = read();
    expect(w.hasValue).toBe(true);
    w.clear();
    expect(onChangeText).toHaveBeenCalledWith('');
    expect(mocks.focus).toHaveBeenCalledTimes(1);
  });
  it('the key cap shows from 1024 up, until the field has focus or a value', async () => {
    mocks.width.value = 1440;
    const empty = (await setup('')).read();
    expect([empty.desktop, empty.keyCapShown]).toEqual([true, true]);
    empty.onFocus();
    const { read } = await setup('');
    expect(read().keyCapShown).toBe(false);
    resetRuntime();
    expect((await setup('anna')).read().keyCapShown).toBe(false);
  });
  it('a phone never draws the key cap', async () => {
    expect((await setup('')).read().desktop).toBe(false);
  });
});
