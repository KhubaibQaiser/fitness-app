import { PlanDeckLoading } from '@gymos/app/features/plan-deck/plan-deck-loading';

// The boundary Cache Components needs around this page's `use(params)` (ADR-0028 W4). The static shell draws the
// Plan deck's own skeleton, which needs no client id, so a hard load paints what it did before the flags and the
// HTML is byte-identical for every client.
const Loading = () => <PlanDeckLoading />;

export default Loading;
