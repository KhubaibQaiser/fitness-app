import { useMemo } from 'react';
import { gdWeavePaths, type GdWeave } from '../../../../../gd-chart-weave';

/** The weave's paths, worked out again only when its places change (the chart re-renders on every tween frame). */
export const useGdWeavePaths = (weave: GdWeave) => useMemo(() => gdWeavePaths(weave), [weave]);
