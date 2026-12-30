import { render, screen } from '@testing-library/react-native';
import type { Redirect } from 'expo-router';
import type { ComponentProps } from 'react';
import type * as ReactNative from 'react-native';
import SettingsNutritionRedirect from '../../app/(coach)/(account)/settings/nutrition';

type RedirectProps = ComponentProps<typeof Redirect>;

jest.mock('expo-router', () => {
  const { Text } = jest.requireActual<typeof ReactNative>('react-native');
  return {
    Redirect: ({ href }: RedirectProps) => {
      if (typeof href !== 'string') throw new Error('Expected the nutrition alias destination');
      return <Text>{href}</Text>;
    },
  };
});

it('redirects the settings nutrition alias to Tools targets', async () => {
  await render(<SettingsNutritionRedirect />);
  expect(screen.getByText('/tools/targets')).toBeTruthy();
});
