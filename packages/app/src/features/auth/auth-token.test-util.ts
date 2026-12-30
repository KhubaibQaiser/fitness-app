import type { AuthTokens } from '@gymos/contracts';

export const AUTH_TEST_TOKENS: AuthTokens = {
  accessToken: 't',
  expiresIn: 1,
  me: {
    userId: 'u',
    name: 'Demo Coach',
    email: 'coach@example.com',
    orgName: 'Demo Gym',
    locale: 'en',
    unitPref: 'metric',
    unitPrefs: { weight: 'kg', height: 'cm', length: 'cm' },
    defaultCountry: 'PK',
    currencyPref: 'PKR',
    roles: ['coach'],
  },
};
