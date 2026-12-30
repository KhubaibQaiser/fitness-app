import { GD_VARS_STYLE_HREF, glassDeckVarsCss } from '../web-vars';

/**
 * Web: the Glass Deck variables' one stylesheet (ADR-0028 W4-shell fix). Every web piece that reads `--gd-*` draws
 * it (the coach shell, the sky, glass surfaces and recipes), and React keeps one sheet per href, so a page carries
 * one copy however many draw it.
 */
export const GlassDeckVarsStyle = () => (
  <style href={GD_VARS_STYLE_HREF} precedence="default">
    {glassDeckVarsCss()}
  </style>
);
