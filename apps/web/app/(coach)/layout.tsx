import { type ReactNode } from 'react';
import { CoachShell } from './coach-shell';

// The shell for every coach address, drawn with no request data: `me` and the rest load in the browser, and
// `GateGuard` inside the shell moves a coach whose session has ended to /login (ADR-0028 W3).
const CoachLayout = ({ children }: { children: ReactNode }) => <CoachShell>{children}</CoachShell>;

export default CoachLayout;
