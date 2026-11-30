import { Platform } from 'react-native';
import type { TypePlatform } from './type-scale';

/** The iOS text styles or Android's type roles; the OS scales them with the user's text size. */
export const TYPE_PLATFORM: TypePlatform = Platform.OS === 'android' ? 'android' : 'ios';
