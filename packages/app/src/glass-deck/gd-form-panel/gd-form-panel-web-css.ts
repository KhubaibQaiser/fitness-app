export const GD_FORM_PANEL_STYLE_HREF = 'gd-form-panel';

export const gdFormPanelWebCss = (): string =>
  '.gd-panel-face{overflow:clip;}' +
  ':has(>.gd-panel-face):focus-visible{outline:none;}' +
  ':focus-visible>.gd-panel-face{outline:2px solid var(--gd-focus);outline-offset:-3px;}';
