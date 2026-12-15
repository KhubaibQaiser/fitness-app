import type { Metadata } from 'next';
import { type ReactNode } from 'react';
import { CoachShell } from './coach-shell';

// No coach page belongs in a search index: every address here is signed-in data or a redirect to /login (ADR-0028
// O365). Next merges this over the root metadata and no deeper segment sets `robots`.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// The shell for every coach address, drawn with no request data: `me` and the rest load in the browser, and
// `GateGuard` inside the shell moves a coach whose session has ended to /login (ADR-0028 W3). The frame is the
// route's layout: `(viewport)`'s, or a `(panel)` subtree's (ADR-0028 W4-shell v2, O362); nothing waits around `children`,
// so the 404's `notFound()` runs before the response starts and answers HTTP 404 (O365).
const CoachLayout = ({ children }: { children: ReactNode }) => <CoachShell>{children}</CoachShell>;

export default CoachLayout;
