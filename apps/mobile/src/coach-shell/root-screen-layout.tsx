import type { ReactElement, ReactNode } from 'react';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { PanelScreenLayout } from './panel-screen-layout';

type ScreenLayoutProps = {
  route: { name: string; params?: object | undefined };
  children: ReactNode;
};
type ScreenLayout = (props: ScreenLayoutProps) => ReactElement;

// One layout per root name, so a stack is given the same function on every render.
const made = new Map<string, ScreenLayout>();

/**
 * A tab stack's `screenLayout` (React Navigation, https://reactnavigation.org/docs/navigator#screen-layout;
 * expo-router's `Stack.Screen` forwards no per-screen `layout`) for a stack whose root is rebuilt in Glass Deck:
 * the root reads its own URL and stands on the tab's sky with no panel (O409, as Today's stack); every other
 * screen, not rebuilt yet, keeps the canvas panel above the dock (9.33 "On native").
 */
export const rootScreenLayout = (rootName: string): ScreenLayout => {
  const known = made.get(rootName);
  if (known !== undefined) return known;
  const layout: ScreenLayout = ({ route, children }) =>
    route.name === rootName ? (
      <ScreenPath route={route}>{children}</ScreenPath>
    ) : (
      <PanelScreenLayout route={route}>{children}</PanelScreenLayout>
    );
  made.set(rootName, layout);
  return layout;
};
