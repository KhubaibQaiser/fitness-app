import { CheckInSavedLoading } from '@gymos/app/features/check-in-deck/check-in-saved-loading';

// The boundary Cache Components needs around this page's `use(params)` (ADR-0028 W4). The static shell draws the
// screen's veiled sky, which is all the screen draws before it mounts on a hard load, and the finished check-in's
// skeleton once in the browser, as a client navigation's first commit does; neither needs a client id (owner, 2026-12-16).
const Loading = () => <CheckInSavedLoading />;

export default Loading;
