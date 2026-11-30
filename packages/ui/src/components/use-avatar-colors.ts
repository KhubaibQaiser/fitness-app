import { useThemeName } from 'tamagui';
import { avatarColors, avatarSlot } from './avatar-color';

/** The avatar's fill and initials for this client in the current mode. */
export const useAvatarColors = (key: string) =>
  avatarColors(avatarSlot(key), useThemeName().startsWith('dark'));
