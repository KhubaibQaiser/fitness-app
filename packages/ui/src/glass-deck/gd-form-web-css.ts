import { GD_FORM } from './gd-form-spec';
import { cssBezier, GD_BEZIER, GD_MS } from './gd-motion';

export const GD_FORM_STYLE_HREF = 'gd-form';

/**
 * The web motion of the form parts that CSS runs (9.11, 9.12, 9.13): the well's fill, the reveal's slash and the
 * code caret's blink. Components add the class; `gd-rm` (reduced motion, 10.6) shortens the fill to 120 ms
 * and turns the other two off.
 */
export const gdFormWebCss = (): string => {
  const { reveal, cells } = GD_FORM;
  return [
    `.gd-reveal-slash{stroke-dasharray:${reveal.slashLength};transition:stroke-dashoffset ${reveal.slashMs}ms ${cssBezier(reveal.slashBezier)}}`,
    `.gd-rm.gd-reveal-slash{transition:none}`,
    `@keyframes gd-blink{50%{opacity:0}}`,
    `.gd-caret{animation:gd-blink ${cells.caret.blinkMs}ms steps(1) infinite}`,
    `.gd-rm.gd-caret{animation:none}`,
    `.gd-field-ease{transition:background-color ${GD_FORM.field.wellMs}ms ${cssBezier(GD_BEZIER.ease)},box-shadow ${GD_FORM.field.wellMs}ms ${cssBezier(GD_BEZIER.ease)}}`,
    `.gd-rm.gd-field-ease{transition:background-color ${GD_MS.reduced}ms ${cssBezier(GD_BEZIER.ease)},box-shadow ${GD_MS.reduced}ms ${cssBezier(GD_BEZIER.ease)}}`,
  ].join('');
};
