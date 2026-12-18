import { CheckInSky } from '@gymos/app/features/check-in-deck/check-in-sky';

// The boundary Cache Components needs around this page's `use(params)` (ADR-0028 W4). The static shell draws the
// screen's veiled sky, which is all the screen draws before it mounts and needs no client id, so a hard load
// paints what it did before the flags (owner, 2026-12-16).
const Loading = () => <CheckInSky />;

export default Loading;
