import { storage } from '@gymos/platform';

const REMEMBERED_EMAIL_KEY = 'gymos.rememberedEmail';

export const readRememberedEmail = (): string => storage.getItem(REMEMBERED_EMAIL_KEY) ?? '';

export const keepRememberedEmail = (email: string): void => {
  if (email === '') storage.removeItem(REMEMBERED_EMAIL_KEY);
  else storage.setItem(REMEMBERED_EMAIL_KEY, email);
};
