import { renderHook } from '@testing-library/react-native';
import { useCheckInDone } from '../../../../packages/app/src/features/check-in/use-check-in-done';

/**
 * The native build of useCheckInDone (jest-expo resolves use-check-in-done.native.ts), ruling O162:
 * with `from=today` Done and Cancel close the sheet, then go to Today. `from` is a fixed word and
 * never a destination, so any other value behaves as no origin.
 */

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockRouter = { back: mockBack, replace: mockReplace, push: mockPush };
let mockCanGoBack = true;
let mockParams: Record<string, unknown> | undefined;

jest.mock('solito/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('solito/build/router/use-navigation', () => ({
  useNavigation: () => ({ canGoBack: () => mockCanGoBack }),
}));
jest.mock('solito/build/params/use-route', () => ({
  useRoute: () => ({ params: mockParams }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockCanGoBack = true;
});

it.each(['done', 'cancel'] as const)('from=today: %s goes back, then to Today', async (press) => {
  mockParams = { clientId: 'c1', from: 'today', next: 'c2,c3' };
  const { result } = await renderHook(() => useCheckInDone('c1'));

  result.current[press]();

  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(mockPush.mock.calls).toEqual([['/']]);
  // Back first: with no back call recorded, Infinity fails the comparison.
  expect(mockPush.mock.invocationCallOrder[0]).toBeGreaterThan(
    mockBack.mock.invocationCallOrder[0] ?? Infinity,
  );
  expect(mockReplace).not.toHaveBeenCalled();
});

it.each([
  ['no from', undefined],
  ['from=clients', 'clients'],
  ['from=//evil.example', '//evil.example'],
  ['from=TODAY', 'TODAY'],
  ['a repeated from', ['today', 'clients']],
])('%s: Done and Cancel only go back, nothing navigates', async (_name, from) => {
  mockParams = { clientId: 'c1', from };
  const { result } = await renderHook(() => useCheckInDone('c1'));

  result.current.done();
  result.current.cancel();

  expect(mockBack).toHaveBeenCalledTimes(2);
  expect(mockPush).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});

it('from=today and no history: the fallback to the client page runs, then the move to Today', async () => {
  mockCanGoBack = false;
  mockParams = { clientId: 'c1', from: 'today' };
  const { result } = await renderHook(() => useCheckInDone('c1'));

  result.current.done();

  expect(mockReplace.mock.calls).toEqual([['/clients/c1']]);
  expect(mockPush.mock.calls).toEqual([['/']]);
  // The fallback first: with no replace call recorded, Infinity fails the comparison.
  expect(mockPush.mock.invocationCallOrder[0]).toBeGreaterThan(
    mockReplace.mock.invocationCallOrder[0] ?? Infinity,
  );
  expect(mockBack).not.toHaveBeenCalled();
});

it('no from and no history: Done falls back to the client page', async () => {
  mockCanGoBack = false;
  mockParams = { clientId: 'c1' };
  const { result } = await renderHook(() => useCheckInDone('c1'));

  result.current.done();

  expect(mockReplace.mock.calls).toEqual([['/clients/c1']]);
  expect(mockPush).not.toHaveBeenCalled();
  expect(mockBack).not.toHaveBeenCalled();
});
