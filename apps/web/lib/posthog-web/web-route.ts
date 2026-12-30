const PAGE_NAMES = new Set([
  '',
  'check-in',
  'check-ins',
  'clients',
  'dietary',
  'forgot-password',
  'goal',
  'login',
  'meal-plan',
  'meal-planner',
  'meals',
  'new',
  'notifications',
  'nutrition',
  'plan',
  'progress',
  'settings',
  'signup',
  'targets',
  'tools',
  'vitals',
]);

export const webRoute = (pathname: string): string =>
  pathname
    .split('/')
    .map((segment) => (PAGE_NAMES.has(segment) ? segment : ':id'))
    .join('/');
