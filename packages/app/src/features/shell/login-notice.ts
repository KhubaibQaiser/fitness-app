import { isWeb } from '@gymos/platform';

const LOGIN_NOTICES = ['session-ended', 'sign-out-unconfirmed'] as const;
export type LoginNotice = (typeof LOGIN_NOTICES)[number];

export const loginHref = (notice?: LoginNotice): string =>
  notice === undefined ? '/login' : `/login?notice=${notice}`;

export const loadLogin = (notice?: LoginNotice): void => {
  window.location.replace(loginHref(notice));
};

export const readLoginNotice = (): LoginNotice | null => {
  if (!isWeb || typeof window === 'undefined' || window.location.pathname !== '/login') return null;
  const said = new URLSearchParams(window.location.search).getAll('notice');
  if (said.length !== 1) return null;
  return LOGIN_NOTICES.find((notice) => notice === said[0]) ?? null;
};

export const clearLoginNotice = (): void => {
  window.history.replaceState(null, '', '/login');
};
