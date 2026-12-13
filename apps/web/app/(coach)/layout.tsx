import { type ReactNode } from 'react';
import { CoachShell } from './coach-shell';

// The shell for every coach address, drawn with no request data: `me` and the rest load in the browser, and
// `GateGuard` inside the shell moves a coach whose session has ended to /login (ADR-0028 W3). `chrome` is the
// `@chrome` slot: its page for the URL names the route pattern the shell draws from (ADR-0028 W4-shell).
const CoachLayout = ({ chrome, children }: { chrome: ReactNode; children: ReactNode }) => (
  <CoachShell chrome={chrome}>{children}</CoachShell>
);

export default CoachLayout;
