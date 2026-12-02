import { Compass } from '../icons';
import { IllustrationDisc } from './illustration-disc';
import type { IllustrationProps } from './types';

/** 404 (S12, in the shell and public): Compass on a neutral disc. */
export const IllustrationNotFound = (props: IllustrationProps) => (
  <IllustrationDisc icon={Compass} tint="bgSunken" ink="fgSecondary" {...props} />
);
