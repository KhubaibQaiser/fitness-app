import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { INITIAL_DRAFT } from '../../../../packages/app/src/features/client-onboarding/onboarding-types';
import { StepIdentity } from '../../../../packages/app/src/features/client-onboarding/step-identity';

/**
 * ADR-0028 W4: the date of birth's bounds come from `useInBrowser`, which is false in the web's prerender, so the
 * clock is never read there (`use-dob-bounds.test.tsx` covers it). A native app has no prerender and no
 * hydration, so its first render already has the bounds: the last 120 years.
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

it('StepIdentity bounds the date of birth to the last 120 years from its first render', async () => {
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
  const now = new Date();
  const iso = (y: number) =>
    `${y}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  expect(dateProps[0]).toEqual({
    maxDate: iso(now.getFullYear()),
    minDate: iso(now.getFullYear() - 120),
  });
  expect(dateProps.at(-1)).toEqual(dateProps[0]);
});
