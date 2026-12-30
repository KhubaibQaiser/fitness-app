import type { AuthTokens, Me } from '@gymos/contracts';

export const ACCOUNT_TEST_COACH: Me = {
  userId: 'coach-1',
  name: 'Demo Coach',
  email: 'coach@demo.example',
  orgName: 'Demo Gym',
  locale: 'en',
  unitPref: 'metric',
  unitPrefs: { weight: 'kg', height: 'cm', length: 'cm' },
  defaultCountry: 'PK',
  currencyPref: 'PKR',
  roles: ['coach'],
};

export const ACCOUNT_PASSWORD_CHANGED: AuthTokens = { me: ACCOUNT_TEST_COACH, expiresIn: 1 };

export { stubFinishedWebAnimations as stubFinishedAccountAnimations } from './web-test-animations';
