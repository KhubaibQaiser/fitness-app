export const GD_FORM_PANEL_STYLE_HREF = 'gd-form-panel';

/**
 * The panel's focus ring (shared 9.10, 12; the files' `:focus-visible` rule): drawn on its glass face, the box you see,
 * in place of the app's ring on the focusable node. The face is a composited layer (its backdrop filter) that paints
 * over an outline drawn inside the node's own box, and the app's ring (`globals.css`, offset 2) would stand outside
 * the panel. Traced in the S08 intake, PR 591.
 */
export const gdFormPanelWebCss = (): string =>
  ':has(>.gd-panel-face):focus-visible{outline:none;}' +
  ':focus-visible>.gd-panel-face{outline:2px solid var(--gd-focus);outline-offset:-3px;}';
