import { clientIdOf } from './route-map';
import { useAppChrome } from './use-app-chrome';

/** Native: the client a task screen is about, from the façade's path, as before the web split. */
export const useRouteClientId = (task: boolean): string | null => {
  const { pathname } = useAppChrome();
  return task ? clientIdOf(pathname) : null;
};
