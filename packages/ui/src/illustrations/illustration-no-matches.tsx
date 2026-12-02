import { SearchX } from '../icons';
import { IllustrationDisc } from './illustration-disc';
import type { IllustrationProps } from './types';

/** No search matches (S03 Clients search): SearchX on a neutral disc. */
export const IllustrationNoMatches = (props: IllustrationProps) => (
  <IllustrationDisc icon={SearchX} tint="bgSunken" ink="fgSecondary" {...props} />
);
