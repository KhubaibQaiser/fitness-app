'use client';

import { AppScreenBody, type AppScreenProps } from './app-screen/components/app-screen-body';
import { useAppChrome } from './use-app-chrome';
import { useRouteClientId } from './use-route-client-id';

/** `AppScreen` under a real route: its chrome and, on a task screen, its client come from the route. */
export const RoutedAppScreen = (props: AppScreenProps) => {
  const policy = useAppChrome();
  // A task screen about one client opens with the client line (requirement 2).
  const taskClientId = useRouteClientId(!policy.allowMobileTabBar);
  return <AppScreenBody {...props} policy={policy} taskClientId={taskClientId} />;
};
