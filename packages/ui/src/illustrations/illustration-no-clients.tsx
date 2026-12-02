import { UserPlus } from '../icons';
import { IllustrationDisc } from './illustration-disc';
import type { IllustrationProps } from './types';

/** First run, no clients (S03 Clients, S02 Today): UserPlus on the Sunflower wash. */
export const IllustrationNoClients = (props: IllustrationProps) => (
  <IllustrationDisc icon={UserPlus} tint="actionWash" ink="actionWashText" {...props} />
);
