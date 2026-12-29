import type { PublicConfig } from '@gymos/contracts';

export const legacyConfig: PublicConfig = {
  appName: 'GymOS Coach',
  colors: { primary: '#FACC15', accent: '#2563EB' },
  radius: 'soft',
  terminology: {},
  locales: { default: 'en', enabled: ['en', 'ur'] },
  units: 'metric',
  unitPrefs: { weight: 'kg', height: 'ft_in', length: 'in' },
  defaultCountry: 'PK',
  currency: 'PKR',
  currencies: ['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR'],
  nutrition: {
    weeklyDeltaKg: {
      LOSE: { CONSERVATIVE: -0.5, STANDARD: -1, AGGRESSIVE: -2 },
      GAIN: { CONSERVATIVE: 0.25, STANDARD: 0.5, AGGRESSIVE: 1 },
    },
  },
};
