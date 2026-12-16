import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { INITIAL_DRAFT } from '../../../../packages/app/src/features/client-onboarding/onboarding-types';
import { StepIdentity } from '../../../../packages/app/src/features/client-onboarding/step-identity';

/**
 * ADR-0028 W4: the date of birth's bounds read the clock after mount, never during the first render (the
 * static prerender refuses a clock read in a client component). Once mounted, the bounds are as before.
 */

const dateProps: { maxDate: string | undefined; minDate: string | undefined }[] = [];
jest.mock('@gymos/ui', () => {
  const actual = jest.requireActual<object>('@gymos/ui');
  return {
    ...actual,
    DateField: (props: { maxDate?: string; minDate?: string }) => {
      dateProps.push({ maxDate: props.maxDate, minDate: props.minDate });
      return null;
    },
  };
});

const Providers = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    {children}
  </TamaguiProvider>
);

it('StepIdentity reads no clock on its first render, then bounds the date of birth to the last 120 years', async () => {
  const noop = () => undefined;
  await render(
    <StepIdentity
      draft={INITIAL_DRAFT}
      errors={{}}
      onPatch={noop}
      onClearError={noop}
      onComplete={noop}
    />,
    { wrapper: Providers },
  );
  expect(dateProps[0]).toEqual({ maxDate: undefined, minDate: undefined });
  const now = new Date();
  const iso = (y: number) =>
    `${y}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  expect(dateProps.at(-1)).toEqual({
    maxDate: iso(now.getFullYear()),
    minDate: iso(now.getFullYear() - 120),
  });
});
