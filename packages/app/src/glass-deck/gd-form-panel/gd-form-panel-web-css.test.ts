import { describe, expect, it } from 'vitest';
import { gdFormPanelWebCss } from './gd-form-panel-web-css';

describe('the form panel focus ring (shared 9.10, 12)', () => {
  it('draws the ring on the glass face and none on the focusable node', () => {
    expect(gdFormPanelWebCss()).toBe(
      '.gd-panel-face{overflow:clip;}:has(>.gd-panel-face):focus-visible{outline:none;}:focus-visible>.gd-panel-face{outline:2px solid var(--gd-focus);outline-offset:-3px;}',
    );
  });
});
