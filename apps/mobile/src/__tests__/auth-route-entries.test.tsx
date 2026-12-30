import { render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import type * as ReactNative from 'react-native';
import type { AuthStandalone } from '@gymos/app/features/auth/auth-standalone';
import ForgotPasswordRoute from '../../app/(auth)/forgot-password';
import LoginRoute from '../../app/(auth)/login';
import SignupRoute from '../../app/(auth)/signup';

type AuthProps = ComponentProps<typeof AuthStandalone>;

jest.mock('@gymos/app/features/auth/auth-standalone', () => {
  const { Text } = jest.requireActual<typeof ReactNative>('react-native');
  return { AuthStandalone: ({ initial }: AuthProps) => <Text>{initial}</Text> };
});

it.each([
  ['login', LoginRoute, 'signin'],
  ['signup', SignupRoute, 'signup'],
  ['forgot-password', ForgotPasswordRoute, 'forgot'],
] as const)('starts the shared auth screen in the %s route mode', async (_route, Entry, mode) => {
  await render(<Entry />);
  expect(screen.getByText(mode)).toBeTruthy();
});
