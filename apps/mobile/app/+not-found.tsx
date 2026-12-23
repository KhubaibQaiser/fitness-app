import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen.native';
import { useSessionPresence } from '@gymos/app/features/shell/use-session-presence';

/**
 * The Glass Deck 404 at the app root (Expo Router documents `+not-found` only there,
 * https://docs.expo.dev/router/error-handling/): the window with no dock, signed in and out alike (plan Q14).
 */
export default function NotFound() {
  return <NotFoundDeckScreen signedIn={useSessionPresence()} />;
}
