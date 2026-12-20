import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ToolsNativeScreen } from '@gymos/app/features/tools-deck/tools-native-screen.native';
import { GlassDeckSky } from '@gymos/ui';

/**
 * Dev only: Tools held in its loading state (S10 state 1) for pictures, which the local API answers too fast to
 * see. Its own query client disables every query, and a disabled query with no data stays pending
 * (https://tanstack.com/query/latest/docs/framework/react/guides/disabling-queries), so the profile and the
 * config never arrive. The app's own client and cache are untouched.
 */
export const PartsToolsLoading = () => {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { enabled: false } } }),
  );
  return (
    <QueryClientProvider client={client}>
      <GestureHandlerRootView style={styles.fill}>
        <GlassDeckSky />
        <ToolsNativeScreen />
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
};

const styles = StyleSheet.create({ fill: { flex: 1 } });
