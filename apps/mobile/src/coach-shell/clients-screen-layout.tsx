import type { ReactNode } from 'react';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { PanelScreenLayout } from './panel-screen-layout';

/** The Clients stack's roster route, the one Glass Deck screen in it (native C2). */
export const CLIENTS_ROSTER_ROUTE = 'clients/index';

/**
 * The Clients stack's `screenLayout` (React Navigation, https://reactnavigation.org/docs/navigator#screen-layout;
 * expo-router's `Stack.Screen` forwards no per-screen `layout`). The roster is the Glass Deck screen: it reads its
 * own URL and stands on the tab's sky with no panel (O409, as Today's stack). The screens not rebuilt yet keep the
 * canvas panel above the dock.
 */
export const ClientsScreenLayout = ({
  route,
  children,
}: {
  route: { name: string; params?: object | undefined };
  children: ReactNode;
}) =>
  route.name === CLIENTS_ROSTER_ROUTE ? (
    <ScreenPath route={route}>{children}</ScreenPath>
  ) : (
    <PanelScreenLayout route={route}>{children}</PanelScreenLayout>
  );
