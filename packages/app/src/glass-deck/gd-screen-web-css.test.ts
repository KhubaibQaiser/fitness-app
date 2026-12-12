import { describe, expect, it } from 'vitest';
import { GD_DOC_MEDIA, gdScreenWebCss } from './gd-screen-web-css';

const css = gdScreenWebCss();
const at = css.indexOf(`@media ${GD_DOC_MEDIA}{`);
const wide = css.slice(0, at);
const phone = css.slice(at);

type Rule = {
  media: string | null;
  selector: string;
  decls: Record<string, string>;
  order: number;
};

/** The sheet's rules in source order; it nests at most one level of `@media`. */
const rules = (sheet: string): Rule[] => {
  const out: Rule[] = [];
  const read = (body: string, media: string | null) => {
    for (const [, selector = '', block = ''] of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const decls: Record<string, string> = {};
      for (const d of block.split(';').filter(Boolean)) {
        const i = d.indexOf(':');
        decls[d.slice(0, i)] = d.slice(i + 1);
      }
      out.push({ media, selector, decls, order: out.length });
    }
  };
  let rest = sheet;
  while (rest) {
    const at = rest.indexOf('@media');
    read(at < 0 ? rest : rest.slice(0, at), null);
    if (at < 0) break;
    const open = rest.indexOf('{', at);
    let depth = 1;
    let end = open + 1;
    for (; depth > 0; end++) {
      if (end >= rest.length) throw new Error('unbalanced @media block');
      if (rest[end] === '{') depth++;
      if (rest[end] === '}') depth--;
    }
    // `end` is one past the block's closing brace.
    read(rest.slice(open + 1, end - 1), rest.slice(at + 6, open).trim());
    rest = rest.slice(end);
  }
  return out;
};

/** Whether this sheet's media conditions hold at a width, in a browser tab. */
const holds = (media: string | null, width: number): boolean => {
  if (!media) return true;
  if (media.startsWith('not all and ')) return !holds(media.slice(12), width);
  return media.split(' and ').every((q) => {
    const max = /\(max-width:([\d.]+)px\)/.exec(q);
    if (max) return width <= Number(max[1]);
    if (q === '(display-mode:browser)') return true;
    throw new Error(`unknown media query ${q}`);
  });
};

/** The value the cascade gives a property on the signed-out window's root: specificity, then source order. */
const windowValue = (prop: string, width: number) => {
  const own = rules(css).filter(
    (r) =>
      prop in r.decls &&
      holds(r.media, width) &&
      r.selector.replace(/\[data-gd-screen(=window)?\]/g, '') === '',
  );
  const specificity = (r: Rule) => r.selector.split('[').length - 1;
  own.sort((a, b) => specificity(a) - specificity(b) || a.order - b.order);
  return own.at(-1)?.decls[prop];
};

describe('the shared screen layer (ADR-0025)', () => {
  it('the signed-out window is as tall as the window from 1024, and grows with its content under it', () => {
    expect(windowValue('height', 1440)).toBe('var(--gd-window-h)');
    expect(windowValue('height', 1024)).toBe('var(--gd-window-h)');
    expect(windowValue('height', 1023)).toBe('auto');
    expect(windowValue('height', 390)).toBe('auto');
    expect(windowValue('min-height', 390)).toBe('var(--gd-window-h)');
    expect(windowValue('overflow', 390)).toBe('clip');
  });

  it('from 1024 keeps the clipped boxes screens had: root, window and column', () => {
    expect(wide).toContain(
      '[data-gd-screen][data-gd-screen]{position:absolute;inset:0;overflow:hidden;}',
    );
    expect(wide).toContain('[data-gd-screen=window]{position:relative;inset:auto;}');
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
    expect(phone).toContain('overflow:clip;padding-top:var(--gd-safe-t);}');
    expect(css).not.toMatch(/env\(|--gd-top-clear|GAP/);
    // WebKit skips a viewport-sized fixed box with a negative z-index when it picks Safari's bar colour, so
    // content passes under the bars over the sky; isolation keeps the sky above the page's background.
    expect(phone).toContain('.gd-sky{position:fixed;inset:0 0 auto;height:100lvh;z-index:-1;}');
    // Only the signed-out window isolates: in the shell the frame is the context, so a sheet still covers the dock.
    expect(phone).toContain('[data-gd-screen=window]{isolation:isolate;}');
    expect(phone).not.toContain('overflow:clip;isolation:isolate;');
    expect(phone).toContain('[data-gd-dock]{padding-bottom:calc(var(--gd-safe-b) + 84px);}');
  });

  it('in a browser tab under 1024 lets the sky scroll with the page, so it shows under the bars (owner ruling)', () => {
    // Safari clips fixed layers to the layout viewport, which ends at its bars; the installed app keeps the fixed sky.
    expect(
      css.endsWith(
        `@media ${GD_DOC_MEDIA} and (display-mode:browser){[data-gd-screen][data-gd-screen] .gd-sky{position:absolute;inset:0;height:auto;}}`,
      ),
    ).toBe(true);
  });
});
