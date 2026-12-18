import { StaticRoute } from '@gymos/app/features/shell/static-route';
import { VitalsEntrySkeleton } from '@gymos/app/features/vitals-entry/vitals-entry-skeleton';

// The boundary Cache Components needs around this page's `use(params)` (ADR-0028 W4). The static shell draws the
// screen's skeleton, which needs no client id, and `StaticRoute` names the route so the screen frame reads no URL:
// a hard load paints what it did before the flags (owner, 2026-12-16).
const Loading = () => (
  <StaticRoute pattern="/clients/[clientId]/vitals/new">
    <VitalsEntrySkeleton />
  </StaticRoute>
);

export default Loading;
