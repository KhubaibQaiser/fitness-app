import { config } from '../tamagui.config';

/**
 * Web SSR: Next calls the server-inserted-HTML callback on every flush. The theme CSS (about 80 KB) goes into
 * the HTML once, on the first flush; re-sending it put four copies on the hub (F1b review 1, N6). Make one per
 * request. The tenant's brand is not here: the head script and the app put it on the page (ADR-0028 W4b).
 */
export const createThemeStyleFlush = () => {
  let sent = false;
  return () => {
    if (sent) return null;
    sent = true;
    return <style dangerouslySetInnerHTML={{ __html: config.getCSS() }} id="tamagui-css" />;
  };
};
