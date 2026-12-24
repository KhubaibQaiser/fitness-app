import { GD_FORM } from './gd-form-spec';
import { cssBezier, GD_BEZIER, GD_MS } from './gd-motion';

export const GD_FORM_STYLE_HREF = 'gd-form';

/**
 * The web motion of the form parts that CSS runs (9.12 to 9.14): the reveal's slash, the code caret's blink,
 * the primary's band and the success check. Components add the class; `gd-rm` (reduced motion, 10.6) turns
 * each animation off and the check into a 120 ms fade, so nothing is left hidden.
 */
export const gdFormWebCss = (): string => {
  const { reveal, cells, go } = GD_FORM;
  return [
    `.gd-reveal-slash{stroke-dasharray:${reveal.slashLength};transition:stroke-dashoffset ${reveal.slashMs}ms ${cssBezier(reveal.slashBezier)}}`,
    `.gd-rm.gd-reveal-slash{transition:none}`,
    `@keyframes gd-blink{50%{opacity:0}}`,
    `.gd-caret{animation:gd-blink ${cells.caret.blinkMs}ms steps(1) infinite}`,
    `.gd-rm.gd-caret{animation:none}`,
    `@keyframes gd-sweep{from{transform:translateX(${go.band.fromPercent}%)}to{transform:translateX(${go.band.toPercent}%)}}`,
    `.gd-sweep{animation:gd-sweep ${go.band.ms}ms ${cssBezier(go.band.bezier)} infinite}`,
    `.gd-check{stroke-dasharray:${go.check.dash};transition:stroke-dashoffset ${go.check.ms}ms ${cssBezier(go.check.bezier)} ${go.check.delayMs}ms}`,
    `.gd-rm.gd-check{transition:opacity ${GD_MS.reduced}ms linear}`,
    `.gd-field-ease{transition:background-color ${GD_FORM.field.wellMs}ms ${cssBezier(GD_BEZIER.ease)},box-shadow ${GD_FORM.field.wellMs}ms ${cssBezier(GD_BEZIER.ease)}}`,
    `.gd-field-ease input{transition:box-shadow ${GD_FORM.field.wellMs}ms ${cssBezier(GD_BEZIER.ease)}}`,
    // `!important`: the app's reduced-motion rule lets every outline colour fade, and the ring must cut in.
    `.gd-rm.gd-field-ease{transition:background-color ${GD_MS.reduced}ms ${cssBezier(GD_BEZIER.ease)},box-shadow ${GD_MS.reduced}ms ${cssBezier(GD_BEZIER.ease)};transition-property:background-color,box-shadow!important}`,
    `.gd-rm.gd-field-ease input{transition:box-shadow ${GD_MS.reduced}ms ${cssBezier(GD_BEZIER.ease)};transition-property:box-shadow!important}`,
  ].join('');
};
