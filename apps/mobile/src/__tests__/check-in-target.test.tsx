import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { ApiError } from '@gymos/contracts';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { CheckInScreen } from '../../../../packages/app/src/features/check-in';

const due = (id: string) => ({
  id,
  clientId: 'c1',
  goalId: 'g1',
  scheduledFor: '2026-12-21',
  completedAt: null,
  vitalsId: null,
  adherenceRating: null,
  coachNotes: null,
  engineOutput: null,
  status: 'DUE',
});
const mockMutate = jest.fn();
let mockList: unknown;
let mockComplete: unknown;

jest.mock('../../../../packages/app/src/api', () => ({
  useApplyAdjustment: () => ({ isPending: false }),
  useClientCheckIns: () => mockList,
  useCompleteCheckIn: () => mockComplete,
}));
jest.mock('../../../../packages/app/src/features/shell/app-screen/app-screen', () => ({
  AppScreen: ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => (
    <>
      {children}
      {footer}
    </>
  ),
}));
jest.mock('../../../../packages/app/src/features/shell/use-app-router', () => ({
  useAppRouter: () => ({ replace: jest.fn() }),
}));
jest.mock('../../../../packages/app/src/features/check-in/use-check-in-done', () => ({
  useCheckInDone: () => ({ done: jest.fn(), cancel: jest.fn() }),
}));

const ui = () => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <CheckInScreen clientId="c1" />
  </TamaguiProvider>
);

beforeEach(() => {
  jest.clearAllMocks();
  mockList = { isPending: false, data: { items: [due('week-1')] }, refetch: jest.fn() };
  mockComplete = { isPending: false, isError: false, mutate: mockMutate };
});

it('names the check-in that was due at the first edit, also after the list moved on (O543)', async () => {
  const view = await render(ui());
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. 84.2'), '84.2');
  mockList = { isPending: false, data: { items: [due('week-2')] }, refetch: jest.fn() };
  await view.rerender(ui());
  await fireEvent.press(screen.getByText('Submit'));
  await fireEvent.press(screen.getByText('Submit'));
  expect(mockMutate.mock.calls.map(([body]: [unknown]) => body)).toEqual([
    { checkInId: 'week-1', vitals: { weightKg: 84.2 } },
    { checkInId: 'week-1', vitals: { weightKg: 84.2 } },
  ]);
});

it('says it was already completed (O543)', async () => {
  mockComplete = {
    isPending: false,
    isError: true,
    error: new ApiError(409, 'CHECKIN_ALREADY_COMPLETED', 'This check-in was already completed'),
    mutate: mockMutate,
  };
  await render(ui());
  expect(screen.getByText('This check-in was already completed.')).toBeTruthy();
});
