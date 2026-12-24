import type { Metadata } from 'next';
import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen';

export const metadata: Metadata = { title: "This screen isn't on the roster" };

// The root 404, outside the coach group (a production `/dev/today`): the public layout (inbox design.md 5.13).
// A missing coach address answers the coach group's 404 (`(coach)/not-found.tsx`).
const NotFound = () => <NotFoundDeckScreen signedIn={false} />;

export default NotFound;
