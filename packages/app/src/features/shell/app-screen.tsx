'use client';

import { useContext } from 'react';
import { AppScreenBody, type AppScreenProps } from './app-screen-body';
import { getAppRouteChromePolicy } from './route-chrome-policy';
import { RoutedAppScreen } from './routed-app-screen';
import { StaticRouteContext } from './static-route-context';

/**
 * Screen bound to its own route's chrome. In a static shell's fallback (`StaticRoute`) the route is the pattern it
 * names, and no URL is read, so a skeleton can draw there (ADR-0028 W4); elsewhere it is the URL's.
 */
export const AppScreen = (props: AppScreenProps) => {
  const pattern = useContext(StaticRouteContext);
  return pattern === null ? (
    <RoutedAppScreen {...props} />
  ) : (
    <AppScreenBody {...props} policy={getAppRouteChromePolicy(pattern)} taskClientId={null} />
  );
};
