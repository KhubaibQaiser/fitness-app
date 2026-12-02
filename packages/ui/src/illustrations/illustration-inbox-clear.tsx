import { Inbox } from '../icons';
import { IllustrationDisc } from './illustration-disc';
import type { IllustrationProps } from './types';

/** Inbox clear (S12 Inbox): Inbox in the success colour on a neutral disc, with no status fill (ruling T6). */
export const IllustrationInboxClear = (props: IllustrationProps) => (
  <IllustrationDisc icon={Inbox} tint="bgSunken" ink="statusSuccessText" {...props} />
);
