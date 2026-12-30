'use client';

import { Suspense, useContext } from 'react';
import { getAppRouteChromePolicy } from '../route-chrome-policy';
import { RoutedAppScreen } from '../routed-app-screen';
import { StaticRouteContext } from '../static-route-context';
import { StaticTaskClientLine } from '../static-task-client-line';
import { AppScreenBody, type AppScreenProps } from './components/app-screen-body';

/**
 * Screen bound to its own route's chrome. In a static shell's fallback (`StaticRoute`) the route is the pattern it
 * names, and no URL is read, so a skeleton can draw there (ADR-0028 W4); elsewhere it is the URL's. A task screen's
 * client line is the one part that needs the URL, so there it is a leaf of its own under Suspense, and the page's
 * commit finds the line already drawn.
 */
export const AppScreen = (props: AppScreenProps) => {
  const pattern = useContext(StaticRouteContext);
  if (pattern === null) return <RoutedAppScreen {...props} />;
  const policy = getAppRouteChromePolicy(pattern);
  return (
    <AppScreenBody
      {...props}
      policy={policy}
      taskClientId={null}
      taskLine={
        policy.allowMobileTabBar ? undefined : (
          <Suspense fallback={null}>
            <StaticTaskClientLine />
          </Suspense>
        )
      }
    />
  );
};
