import { TodayRouteSkeleton } from '@gymos/app/features/today-deck/today-route-skeleton';

// Next wraps `page.tsx` beside this file in a Suspense boundary, so this shows at once while Today's server render
// finishes (loading.js docs). Today sits in its own route group so no other route inherits this skeleton.
const Loading = () => <TodayRouteSkeleton />;

export default Loading;
