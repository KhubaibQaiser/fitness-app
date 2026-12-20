import type { ReactNode } from 'react';
import Animated, { type EntryExitAnimationFunction } from 'react-native-reanimated';

/** Native: a well of the inputs pane that rises when it arrives with a new calculator (Tools 7.3), else still. */
export const ToolsNativeRise = ({
  entering,
  children,
}: {
  entering: EntryExitAnimationFunction | undefined;
  children: ReactNode;
}) => <Animated.View {...(entering === undefined ? {} : { entering })}>{children}</Animated.View>;
