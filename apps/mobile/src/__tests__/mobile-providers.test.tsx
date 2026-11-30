import { render, screen } from '@testing-library/react-native';
import { useFonts } from 'expo-font';
import { type ReactNode } from 'react';
import { Text } from 'react-native';
import { MobileProviders } from '../mobile-providers';

jest.mock('expo-font', () => ({
  useFonts: jest.fn(),
}));

jest.mock('@gymos/app/provider', () => ({
  AppProviders: ({ children }: { children: ReactNode }) => children,
}));

// The tenant brand has applied; tenant-brand.test.tsx covers the wait before it.
jest.mock('@gymos/app/provider/use-tenant-brand', () => ({
  useTenantBrand: () => ({ brand: '#1D4ED8' }),
}));

jest.mock('@gymos/platform', () => ({
  ThemeModeProvider: ({ children }: { children: ReactNode }) => children,
}));

const mockedUseFonts = jest.mocked(useFonts);

describe('MobileProviders', () => {
  it('keeps Tamagui theme context while fonts load', async () => {
    mockedUseFonts.mockReturnValue([false, null]);

    // RNTL 14's render is async; a render error rejects and fails the test.
    await render(
      <MobileProviders>
        <Text>child</Text>
      </MobileProviders>,
    );

    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.getByText('child')).toBeTruthy();
  });

  it('renders children after fonts load', async () => {
    mockedUseFonts.mockReturnValue([true, null]);

    await render(
      <MobileProviders>
        <Text>ready</Text>
      </MobileProviders>,
    );

    expect(screen.getByText('ready')).toBeTruthy();
  });
});
