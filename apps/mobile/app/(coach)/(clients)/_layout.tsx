import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { routeTitle } from '@gymos/app/features/shell/route-map';

// The roster sits under a deep-linked hub, so Back returns to it (section 7).
export const unstable_settings = { initialRouteName: 'clients/index' };

// Task screens (section 7): a form sheet on iOS, a full-screen dialog on Android. Full height, because
// the screens' footers sit at the bottom of their own scroll view.
const TASK: {
  presentation: 'formSheet' | 'fullScreenModal';
  sheetAllowedDetents?: number[];
  sheetGrabberVisible?: boolean;
} =
  Platform.OS === 'ios'
    ? { presentation: 'formSheet', sheetAllowedDetents: [1], sheetGrabberVisible: true }
    : { presentation: 'fullScreenModal' };
const TASK_ROUTES = [
  'clients/[clientId]/check-in',
  'clients/[clientId]/check-ins/[checkInId]',
  'clients/[clientId]/vitals/new',
  'clients/[clientId]/goal/new',
  'clients/[clientId]/dietary',
];

/** Clients' stack: the roster, intake as a full-screen modal, the hub and its tasks; the plan editor pushes. */
export default function ClientsStack() {
  return (
    <Stack screenOptions={({ route }) => ({ title: routeTitle(route.name) })}>
      <Stack.Screen name="clients/index" options={{ headerLargeTitleEnabled: true }} />
      <Stack.Screen name="clients/new" options={{ presentation: 'fullScreenModal' }} />
      {TASK_ROUTES.map((name) => (
        <Stack.Screen key={name} name={name} options={TASK} />
      ))}
    </Stack>
  );
}
