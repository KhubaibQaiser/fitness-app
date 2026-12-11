import { describe, expect, it } from 'vitest';
import { GD_DOC_MEDIA, gdScreenWebCss } from './gd-screen-web-css';

const css = gdScreenWebCss();
const at = css.indexOf(`@media ${GD_DOC_MEDIA}{`);
const wide = css.slice(0, at);
const phone = css.slice(at);

describe('the shared screen layer (ADR-0025)', () => {
  it('from 1024 keeps the clipped boxes screens had: root, window and column', () => {
    expect(wide).toContain(
      '[data-gd-screen][data-gd-screen]{position:absolute;inset:0;overflow:hidden;}',
    );
    expect(wide).toContain(
      '[data-gd-screen=window]{position:relative;inset:auto;height:var(--gd-window-h);}',
    );
    expect(wide).toContain('[data-gd-col][data-gd-col]{position:absolute;}');
  });

  it('under 1024 lets the document scroll, but only in a frame that holds a screen on the layer', () => {
    expect(phone).toContain(
      '.gd-frame.gd-frame:has([data-gd-screen]){height:auto!important;min-height:var(--gd-window-h);overflow:visible!important;}',
    );
    expect(phone).toContain('[data-gd-screen]) [data-gd-nav]{position:fixed!important;}');
    expect(phone).toMatch(
      /\[data-gd-scroll\]\[data-gd-scroll\]\{flex:1 0 auto;overflow:clip;transform:none;/,
    );
  });

  it('under 1024 starts at the top safe area with no gap, and keeps the sky fixed behind', () => {
    expect(phone).toContain('isolation:isolate;padding-top:var(--gd-safe-t);}');
    expect(css).not.toMatch(/env\(|--gd-top-clear|GAP/);
    // WebKit skips a viewport-sized fixed box with a negative z-index when it picks Safari's bar colour, so
    // content passes under the bars over the sky; isolation keeps the sky above the page's background.
    expect(phone).toContain('.gd-sky{position:fixed;inset:0 0 auto;height:100lvh;z-index:-1;}');
    expect(phone).toContain('overflow:clip;isolation:isolate;');
    expect(phone).toContain('[data-gd-dock]{padding-bottom:calc(var(--gd-safe-b) + 84px);}');
  });
});
