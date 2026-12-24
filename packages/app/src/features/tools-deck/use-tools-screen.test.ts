import { beforeEach, expect, it, vi } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };
const account = vi.hoisted(() => ({ unitPrefs: {} }));

vi.mock('react', async () => ({
  ...(await import('../../glass-deck/fake-react-test-runtime')).fakeReact,
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read(),
}));
vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: 390 }) }));
vi.mock('@gymos/ui', () => ({ useReducedMotion: () => false }));
vi.mock('../../components/use-in-browser', () => ({ useInBrowser: () => true }));
vi.mock('../../api', () => ({
  useMe: () => ({ data: account }),
  usePublicConfig: () => ({ data: {} }),
}));

const { useToolsScreen } = await import('./use-tools-screen');

const screenIn = (units: UnitPrefs) => {
  account.unitPrefs = units;
  render(useToolsScreen);
  return render(useToolsScreen);
};

beforeEach(resetRuntime);

it('converts a typed weight and height when the unit changes on Account (B32)', () => {
  const before = screenIn(METRIC);
  before.setValue('weight', '80');
  before.setValue('heightCm', '188');
  expect(screenIn(IMPERIAL).values).toMatchObject({
    weight: '176.4',
    heightFt: '6',
    heightIn: '2',
  });
  expect(screenIn(METRIC).values).toMatchObject({ weight: '80', heightCm: '188' });
});

it('keeps a wrong height marked in the new unit', () => {
  screenIn(METRIC).setValue('heightCm', '500');
  screenIn(METRIC).check('heightCm');
  expect(screenIn(METRIC).bad).toEqual(['heightCm']);
  const after = screenIn(IMPERIAL);
  expect(after.values.heightFt).toBe('16');
  expect(after.bad).toEqual(['heightFt']);
});
