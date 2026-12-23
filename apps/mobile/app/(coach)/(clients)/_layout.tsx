import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { ClientName } from '@gymos/app/features/shell/client-name';
import { parentHref, routePath, routeTitle } from '@gymos/app/features/shell/route-map';
import { TaskCloseButton } from '@gymos/app/features/shell/task-close-button';
import { ClearStackTheme } from '../../../src/coach-shell/clear-stack-theme';
import {
  CLIENTS_ROSTER_ROUTE,
  ClientsScreenLayout,
} from '../../../src/coach-shell/clients-screen-layout';
import { TabSky } from '../../../src/coach-shell/tab-sky';

// The roster sits under a deep-linked hub, so Back returns to it (section 7).
export const unstable_settings = { initialRouteName: 'clients/index' };

// Task screens (section 7): a form sheet on iOS, a full-screen dialog on Android. Full height, because
// the screens' footers sit at the bottom of their own scroll view. The iOS sheet can't be swiped away
// until screens report unsaved edits (N4): Close, which asks first, is the way out.
const TASK: {
  presentation: 'formSheet' | 'fullScreenModal';
  sheetAllowedDetents?: number[];
  sheetGrabberVisible?: boolean;
  gestureEnabled?: boolean;
} =
  Platform.OS === 'ios'
    ? {
        presentation: 'formSheet',
        sheetAllowedDetents: [1],
        sheetGrabberVisible: false,
        gestureEnabled: false,
      }
    : { presentation: 'fullScreenModal' };
const TASK_ROUTES = [
  'clients/[clientId]/check-in',
  'clients/[clientId]/check-ins/[checkInId]',
  'clients/[clientId]/vitals/new',
  'clients/[clientId]/goal/new',
  'clients/[clientId]/dietary',
];

type Route = { name: string; params?: object | undefined };

const taskOptions = ({ route }: { route: Route }) => ({
  ...TASK,
  headerBackVisible: false,
  headerLeft: () => (
    <TaskCloseButton parentHref={parentHref(routePath(route.name, route.params))} />
  ),
});

const hubOptions = ({ route }: { route: Route }) => {
  const id = (route.params as { clientId?: unknown } | undefined)?.clientId;
  if (typeof id !== 'string') throw new Error('The client hub has no clientId param');
  return { headerTitle: () => <ClientName clientId={id} current /> };
};

/** Clients' stack: the roster, intake as a full-screen modal, the hub and its tasks; the plan editor pushes. */
export default function ClientsStack() {
  return (
    // The roster draws its own header; the rest stand on the canvas panel above the dock (9.33 "On native",
    // O409). All on the tab's own sky (O421).
    <TabSky>
      <ClearStackTheme>
        <Stack
          screenLayout={ClientsScreenLayout}
          // iOS: the collapsed bar draws the system material, so content never shows through it (F3).
          screenOptions={({ route }) => ({
            title: routeTitle(route.name),
            headerBlurEffect: 'systemChromeMaterial',
          })}
        >
          <Stack.Screen name={CLIENTS_ROSTER_ROUTE} options={{ headerShown: false }} />
          <Stack.Screen name="clients/new" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="clients/[clientId]/index" options={hubOptions} />
          {TASK_ROUTES.map((name) => (
            <Stack.Screen key={name} name={name} options={taskOptions} />
          ))}
        </Stack>
      </ClearStackTheme>
    </TabSky>
  );
}
