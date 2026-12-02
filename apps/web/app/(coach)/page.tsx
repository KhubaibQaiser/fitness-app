import { HydrationBoundary } from '@tanstack/react-query';
import { HomeScreen } from '@gymos/app/features/home';
import { dehydrateToday } from '../../lib/prefetch-today';
import { requestCookieHeader } from '../../lib/request-cookies';

// Today reads one GET /v1/today (F7.1) at the server's default scope, the key the screen starts on.
const Page = async () => {
  const state = await dehydrateToday({ cookieHeader: await requestCookieHeader() });
  return (
    <HydrationBoundary state={state}>
      <HomeScreen />
    </HydrationBoundary>
  );
};

export default Page;
