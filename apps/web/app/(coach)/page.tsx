import { HydrationBoundary } from '@tanstack/react-query';
import { TodayDeckScreen } from '@gymos/app/features/today-deck/today-deck-screen';
import { dehydrateToday } from '../../lib/prefetch-today';
import { requestCookieHeader } from '../../lib/request-cookies';

// Today reads one GET /v1/today (F7.1) at the server's default scope, the key the screen starts on.
// The Glass Deck Today (PR 8) owns the viewport; the native app draws its own twin, TodayNativeScreen.
const Page = async () => {
  const state = await dehydrateToday({ cookieHeader: await requestCookieHeader() });
  return (
    <HydrationBoundary state={state}>
      <TodayDeckScreen />
    </HydrationBoundary>
  );
};

export default Page;
