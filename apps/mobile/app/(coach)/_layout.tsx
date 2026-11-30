import { Slot, usePathname } from 'expo-router';
import { GateGuard } from '@gymos/app/features/shell/gate-guard';
import { PathnameProvider } from '@gymos/platform';

// WIP (F6): the web AppShell no longer renders here. The native tabs over the four stacks
// ((today), (clients), (tools), (account)) land once the owner picks requirement 4's options.
export default function CoachLayout() {
  // The B4 façade: shared chrome reads Expo Router's pathname, never Solito's (F6 requirement 7).
  const pathname = usePathname();
  return (
    <PathnameProvider pathname={pathname}>
      <GateGuard>
        <Slot />
      </GateGuard>
    </PathnameProvider>
  );
}
