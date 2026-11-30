export type PrimaryNavHref = '/' | '/clients' | '/tools' | '/settings';

export type PrimaryNavItem = {
  href: PrimaryNavHref;
  label: string;
  /** The tab's own native stack: the Expo Router group under `apps/mobile/app/(coach)/`. */
  stack: '(today)' | '(clients)' | '(tools)' | '(account)';
  /** SF Symbols (iOS) and Material Symbols (Android); the selected icon draws filled where one exists. */
  sf: { default: string; selected: string };
  md: { default: string; selected: string };
};

/** The four tabs (A6, F6 requirement 4). Home is labelled Today and Settings Account; the URLs stay. */
export const PRIMARY_NAV: readonly PrimaryNavItem[] = [
  {
    href: '/',
    label: 'Today',
    stack: '(today)',
    // SF Symbols has no filled checklist; the 600 label carries the selection there.
    sf: { default: 'checklist', selected: 'checklist' },
    md: { default: 'checklist', selected: 'checklist' },
  },
  {
    href: '/clients',
    label: 'Clients',
    stack: '(clients)',
    sf: { default: 'person.2', selected: 'person.2.fill' },
    md: { default: 'group', selected: 'group' },
  },
  {
    href: '/tools',
    label: 'Tools',
    stack: '(tools)',
    sf: { default: 'wrench.and.screwdriver', selected: 'wrench.and.screwdriver.fill' },
    md: { default: 'build', selected: 'build' },
  },
  {
    href: '/settings',
    label: 'Account',
    stack: '(account)',
    sf: { default: 'person.crop.circle', selected: 'person.crop.circle.fill' },
    md: { default: 'account_circle', selected: 'account_circle' },
  },
];

const under = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/**
 * The tab a path belongs to (F6 requirement 8): Clients on every client route, tasks included; Tools on
 * both guides; Account on every `/settings` page; Today on the inbox. Null outside the four stacks.
 */
export const activeNavHref = (pathname: string): PrimaryNavHref | null => {
  if (pathname === '/' || under(pathname, '/notifications')) return '/';
  return PRIMARY_NAV.find(({ href }) => href !== '/' && under(pathname, href))?.href ?? null;
};
