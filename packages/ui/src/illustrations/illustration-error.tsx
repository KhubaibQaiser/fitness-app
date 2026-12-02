import { CircleAlert } from '../icons';
import { IllustrationDisc } from './illustration-disc';
import type { IllustrationProps } from './types';

/** Generic error, any screen's load error with retry: CircleAlert on the danger wash. */
export const IllustrationError = (props: IllustrationProps) => (
  <IllustrationDisc
    icon={CircleAlert}
    tint="statusDangerWash"
    ink="statusDangerWashText"
    {...props}
  />
);
