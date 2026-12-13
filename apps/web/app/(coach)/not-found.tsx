import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen';

// The coach group's 404, inside the shell (inbox design.md 5.12). Only a signed-in visitor sees it: the head
// script sends a signed-out one to /login before paint (ADR-0028 Decision 2, W2).
const NotFound = () => <NotFoundDeckScreen signedIn />;

export default NotFound;
