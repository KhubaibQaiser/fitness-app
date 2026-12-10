import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen';
import { hasSession } from '../../lib/has-session';

// The coach group's 404: signed in inside the shell (inbox design.md 5.12); signed out, for an address the
// sign-in proxy does not see, the public layout (5.13).
const NotFound = async () => <NotFoundDeckScreen signedIn={await hasSession()} />;

export default NotFound;
