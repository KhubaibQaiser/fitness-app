import type { Metadata } from 'next';
import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen';
import { FullViewportFrame } from '@gymos/app/features/shell/full-viewport-frame';

export const metadata: Metadata = { title: "This screen isn't on the roster" };

// The coach group's 404, inside the shell (inbox design.md 5.12). It replaces the coach layout's children, so it
// draws the Glass Deck frame itself, as the `(viewport)` layout does. An unknown path reaches it through
// `(viewport)/[...missing]`, whose `loading.tsx` lets `notFound()` run in the prerender, so the response is a 404 with
// the prerendered shell and its head script, which sends a signed-out visitor to /login before paint (ADR-0028 O365, O368).
const NotFound = () => (
  <FullViewportFrame>
    <NotFoundDeckScreen signedIn />
  </FullViewportFrame>
);

export default NotFound;
