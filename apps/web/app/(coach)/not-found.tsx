import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen';
import { FullViewportFrame } from '@gymos/app/features/shell/full-viewport-frame';

// The coach group's 404, inside the shell (inbox design.md 5.12). It replaces the coach layout's children, so it
// draws the Glass Deck frame itself, as the `(viewport)` layout does. Only a signed-in visitor sees it: the head
// script sends a signed-out one to /login before paint (ADR-0028 Decision 2, W2).
const NotFound = () => (
  <FullViewportFrame>
    <NotFoundDeckScreen signedIn />
  </FullViewportFrame>
);

export default NotFound;
