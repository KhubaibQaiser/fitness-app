import { config } from '../tamagui.config';
import { deriveBrandTheme } from '../tokens/brand-theme';
import { tenantBrandCss } from './tenant-brand';

/**
 * Web SSR: Next calls the server-inserted-HTML callback on every flush. The theme CSS (about 80 KB) and the
 * tenant's brand go into the HTML once, on the first flush; re-sending them put four copies on the hub (F1b
 * review 1, N6). Make one per request.
 */
export const createThemeStyleFlush = (brand: string) => {
  let sent = false;
  return () => {
    if (sent) return null;
    sent = true;
    return (
      <>
        <style dangerouslySetInnerHTML={{ __html: config.getCSS() }} id="tamagui-css" />
        <style
          dangerouslySetInnerHTML={{ __html: tenantBrandCss(deriveBrandTheme(brand)) }}
          id="gymos-tenant-brand"
        />
      </>
    );
  };
};
