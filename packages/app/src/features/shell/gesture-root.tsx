'use client';

import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

/**
 * The Gesture Handler root. Gestures (the Today card's drag, the scrubber) do not run without it, on web
 * as on native. One root around the whole shell, filling the viewport the shell already bounds.
 */
export const GestureRoot = ({ children }: { children: ReactNode }) => (
  <GestureHandlerRootView style={{ flex: 1 }}>{children}</GestureHandlerRootView>
);
