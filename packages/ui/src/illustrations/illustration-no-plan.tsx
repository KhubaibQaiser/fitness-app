import { ClipboardList } from '../icons';
import { IllustrationDisc } from './illustration-disc';
import type { IllustrationProps } from './types';

/** No plan yet (S06 Plan tab): ClipboardList on the Sunflower wash. */
export const IllustrationNoPlan = (props: IllustrationProps) => (
  <IllustrationDisc icon={ClipboardList} tint="actionWash" ink="actionWashText" {...props} />
);
