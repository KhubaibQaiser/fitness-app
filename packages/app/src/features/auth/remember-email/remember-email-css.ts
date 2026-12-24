import { cssBezier, GD_BEZIER, GD_MS, gdVar } from '@gymos/ui';
import { AUTH } from '../auth-spec';

const { rememberCheck: check } = AUTH;
const ROW = '.gd-auth .gd-auth-remember';
const FORGET = '.gd-auth .gd-auth-forget';

export const rememberEmailCss = (): string =>
  `${ROW}{position:relative;display:flex;align-items:center;gap:${check.gap}px;min-height:${check.minHeight}px;cursor:pointer;user-select:none;-webkit-user-select:none;}` +
  `${ROW} input{position:absolute;left:0;top:50%;width:${check.box}px;height:${check.box}px;margin:${-check.box / 2}px 0 0;appearance:none;background:none;border:0;outline:none;cursor:pointer;}` +
  `${ROW}>i{flex:none;width:${check.box}px;height:${check.box}px;border-radius:${check.radius}px;display:grid;place-items:center;background:${gdVar('field')};box-shadow:inset 0 0 0 ${check.edge}px ${gdVar('ink2')};color:${gdVar('onLens')};transition:background-color ${GD_MS.fade}ms,box-shadow ${GD_MS.fade}ms;}` +
  `${ROW}>i path{stroke-dasharray:${check.dash};stroke-dashoffset:${check.dash};transition:stroke-dashoffset ${GD_MS.move}ms ${cssBezier(GD_BEZIER.out)};}` +
  `${ROW} input:checked+i{background:${gdVar('lens')};box-shadow:none;}` +
  `${ROW} input:checked+i path{stroke-dashoffset:0;}` +
  `${ROW} input:focus-visible+i{outline:2px solid ${gdVar('focus')};outline-offset:2px;}` +
  `${FORGET}{opacity:0;visibility:hidden;transition:opacity ${GD_MS.fade}ms linear,visibility 0s linear ${GD_MS.fade}ms;}` +
  `${FORGET}.on{opacity:1;visibility:visible;transition-delay:0s;}` +
  `@media (prefers-reduced-motion:reduce){${ROW}>i path{transition:none;}}`;
