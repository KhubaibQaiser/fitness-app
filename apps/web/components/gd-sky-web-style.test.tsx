import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { GlassDeckSky } from '@gymos/ui/glass-deck-sky';

it('emits the position and both theme colors for each decorative sky pool', () => {
  const html = renderToStaticMarkup(<GlassDeckSky />);

  expect(html).toContain('<div class="gd-sky" aria-hidden="true">');
  expect(html).toContain(
    'data-pool="sun" style="--gd-pool-x:calc(46.352941176470594% + 3.5011764705882342px);' +
      '--gd-pool-y:calc(24.07612456747405% + 24.886920415224914px);' +
      '--gd-pool-c-light:rgb(255,226,169);--gd-pool-c-dark:rgb(255,210,122)"',
  );
  expect(html).toContain(
    'data-pool="cool" style="--gd-pool-x:calc(53.647058823529406% + -3.501176470588227px);' +
      '--gd-pool-y:calc(92% + -40.32000000000001px);' +
      '--gd-pool-c-light:rgb(124,220,207);--gd-pool-c-dark:rgb(53,201,181)"',
  );
});
