import { beforeEach, expect, it, vi } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
import type * as Preview from './intake-preview';
import type { IntakeVisit } from './use-intake-visit';

const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };
const account = vi.hoisted(() => ({ unitPrefs: {} }));

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: 390 }) }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
vi.mock('@gymos/platform', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock('@gymos/ui', () => ({ useReducedMotion: () => false, toast: {} }));
vi.mock('../../api', () => ({
  useMe: () => ({ data: account }),
  usePublicConfig: () => ({ data: {} }),
  useIntakeDraft: () => ({}),
  useDraftClient: () => ({}),
}));
vi.mock('../../components/use-in-browser', () => ({ useInBrowser: () => true }));
vi.mock('../../glass-deck/gd-dock/gd-dock-hold', () => ({}));
vi.mock('../../glass-deck/gd-page-note-box', () => ({ gdPageNoteBox: () => ({}) }));
vi.mock('../../glass-deck/gd-form-panel/gd-panel-settled', () => ({}));
vi.mock('../../glass-deck/use-gd-sidebar-compact', () => ({ useGdContentStart: () => 0 }));
vi.mock('../shell/use-app-router', () => ({ useAppRouter: () => ({}) }));
vi.mock('./intake-preview', async (actual) => ({
  ...(await actual<typeof Preview>()),
  buildIntakeCalc: () => null,
}));
vi.mock('./intake-failed-saves', () => ({
  intakeHref: () => '',
  intakeKept: { read: () => undefined },
}));
vi.mock('./intake-save-options', () => ({ isDraftGone: () => false }));
vi.mock('./use-intake-save', () => ({ useIntakeSave: () => ({ save: () => undefined }) }));
vi.mock('./use-intake-create', () => ({
  useIntakeCreate: () => ({ phase: 'idle', isStale: false, forget: () => undefined }),
}));
vi.mock('./use-intake-leave', () => ({ useIntakeLeave: () => ({}) }));

const { useIntakeScreen } = await import('./use-intake-screen');

const visit: IntakeVisit = {
  coachId: 'c1',
  resumeId: null,
  isWaiting: false,
  refused: null,
  onSaved: () => undefined,
  onHold: () => undefined,
  onEnding: () => undefined,
  onLeft: () => undefined,
};
const screenIn = (units: UnitPrefs) => {
  account.unitPrefs = units;
  render(() => useIntakeScreen(visit));
  return render(() => useIntakeScreen(visit));
};

beforeEach(resetRuntime);

it('converts what is typed when the unit changes on Account (B31)', () => {
  screenIn(METRIC).edit({ name: 'Test Person', heightCm: '188', weight: '80' });
  expect(screenIn(IMPERIAL).values).toMatchObject({
    name: 'Test Person',
    heightCm: '',
    heightFt: '6',
    heightIn: '2',
    weight: '176.37',
  });
});

it('drops only the errors about measured numbers, which name the old unit', () => {
  vi.useFakeTimers();
  screenIn(METRIC).edit({
    name: 'Test Person',
    sex: 'F',
    dob: '1994-03-12',
    phone: '0300 5550142',
  });
  screenIn(METRIC).next();
  screenIn(METRIC).next();
  expect(Object.keys(screenIn(METRIC).errors)).toEqual(['height', 'weight', 'activity']);
  expect(Object.keys(screenIn(IMPERIAL).errors)).toEqual(['activity']);
  vi.useRealTimers();
});
