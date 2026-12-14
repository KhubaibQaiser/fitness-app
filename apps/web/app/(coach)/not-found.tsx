import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen';
import { FullViewportFrame } from '@gymos/app/features/shell/full-viewport-frame';

// The coach group's 404, inside the shell (inbox design.md 5.12). It replaces the coach layout's children, so it
// draws the Glass Deck frame itself, as the `(viewport)` layout does. Its 404 is Next's pre-stream error document,
// which carries no head script, so a signed-out visitor sees it only until `GateGuard`'s 401 moves them to /login;
// PR C's 404 `loading.tsx` restores the head script's before-paint redirect (ADR-0028 O368).
const NotFound = () => (
  <FullViewportFrame>
    <NotFoundDeckScreen signedIn />
  </FullViewportFrame>
);

export default NotFound;
