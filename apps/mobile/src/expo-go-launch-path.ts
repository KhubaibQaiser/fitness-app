import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Linking } from 'react-native';

/** The app path in an Expo Go link (`exp://<host>/--/<path>`), or null when it names none. */
export const pathOfExpoGoLink = (url: string | null): string | null => {
  const at = url?.indexOf('/--/') ?? -1;
  if (url === null || at < 0) return null;
  const path = url.slice(at + 3);
  return path === '/' ? null : path;
};

/**
 * Expo Go only: the path of the deep link that launched the app. Expo Go hands Expo Router no launch URL on
 * iOS (`expo-linking`'s `getLinkingURL()` is null there while React Native's `Linking.getInitialURL()` holds
 * it), so a cold deep link opened `/` (PR 8 pass 6, logged on the iPhone 17 simulator). Dev clients and
 * release builds return null: Expo Router reads their launch URL itself.
 */
export const expoGoLaunchPath = async (): Promise<string | null> =>
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    ? pathOfExpoGoLink((await Linking.getInitialURL()) ?? null)
    : null;
