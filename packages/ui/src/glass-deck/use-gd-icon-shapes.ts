import { useMemo } from 'react';
import { parseGdShapes } from './gd-icon-shape-parts';
import { GD_ICON_SHAPES, type GdIconName } from './gd-icon-shapes';

export const useGdIconShapes = (name: GdIconName) =>
  useMemo(() => parseGdShapes(GD_ICON_SHAPES[name]), [name]);
