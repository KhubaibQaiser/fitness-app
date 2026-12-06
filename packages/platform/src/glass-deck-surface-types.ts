import type { ReactNode } from 'react';
import type { GlassSurfaceBaseProps } from '@gymos/ui';

/** `look` is resolved here, from the platform's accessibility signals, so a caller cannot forget it. */
export type GlassDeckSurfaceProps = Omit<GlassSurfaceBaseProps, 'look' | 'behind'> & {
  children?: ReactNode;
};
