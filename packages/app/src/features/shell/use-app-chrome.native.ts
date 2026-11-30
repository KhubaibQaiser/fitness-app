import { usePathname } from '@gymos/platform';
import { getAppRouteChromePolicy, type AppRouteChromePolicy } from './route-chrome-policy';

/**
 * Native: the B4 pathname façade, which the coach layout feeds from Expo Router. Solito isn't read here
 * (F6 requirement 7): it resolves to the layout's own route on native.
 */
export const useAppChrome = (): AppRouteChromePolicy => {
  const pathname = usePathname();
  if (pathname === null) throw new Error('useAppChrome needs the coach layout’s PathnameProvider');
  return getAppRouteChromePolicy(pathname);
};
