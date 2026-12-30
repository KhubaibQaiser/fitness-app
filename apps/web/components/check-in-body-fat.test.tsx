// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { useRouteTestModel } from './use-route-test-model';

const api = vi.hoisted(() => ({ vitals: {} }));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/clients/c1/check-in',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('../../../packages/app/src/features/check-in/use-check-in-done', () => ({
  useCheckInDone: () => ({ done: vi.fn(), cancel: vi.fn() }),
}));
vi.mock('../../../packages/app/src/api', () => {
  const answered = (data?: object) => () => ({
    isPending: false,
    isError: false,
    isSuccess: true,
    data,
  });
  const idle = () => ({ mutateAsync: vi.fn() });
  return {
    qk: {},
    useApplyAdjustment: idle,
    useCheckIn: answered(),
    useClientCheckIns: answered(),
    useClientDetail: answered({
      client: {
        name: 'Demo Client',
        sex: 'F',
        dob: '1992-03-12',
        heightCm: 165,
        medicalFlags: null,
      },
      goal: null,
      plans: [],
    }),
    useCompleteCheckIn: idle,
    useDueCheckIns: answered(),
    useMe: answered(),
    usePublicConfig: answered(),
    useUpdateCheckIn: idle,
    useVitals: () => ({ ...answered()(), ...api.vitals }),
  };
});

const { useCheckInScreen } =
  await import('../../../packages/app/src/features/check-in-deck/use-check-in-screen');

let root: Root | undefined;
type BodyFat = ReturnType<typeof useCheckInScreen>['bodyFat'];
let bodyFat: BodyFat;
const captureBodyFat = (model: BodyFat) => {
  bodyFat = model;
};
const CheckIn = () => {
  useRouteTestModel(useCheckInScreen({ clientId: 'c1', checkInId: null }).bodyFat, captureBodyFat);
  return null;
};
const draw = () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  act(() =>
    root?.render(
      <QueryClientProvider client={new QueryClient()}>
        <CheckIn />
      </QueryClientProvider>,
    ),
  );
};
afterEach(() => act(() => root?.unmount()));

it('asks for a waist only when the readings are there and hold none', () => {
  api.vitals = { data: { items: [] } };
  draw();
  expect(bodyFat?.value).toBe('Add a waist to see it');
});

it('shows no body fat row when the readings did not load', () => {
  api.vitals = { isSuccess: false, isError: true, data: undefined };
  draw();
  expect(bodyFat).toBeNull();
});
