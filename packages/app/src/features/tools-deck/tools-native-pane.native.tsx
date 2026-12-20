import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import type { useToolsNativePaneResize } from './use-tools-native-pane-resize.native';

/** The glass and its clip take the box's height while a change runs, and their natural height otherwise. */
const FILL = { flexGrow: 1, flexShrink: 1, minHeight: 0 } as const;

/**
 * Native: one Tools pane (Tools 5.3, 5.4): mid glass at the pane's radius around its content. The glass is the
 * box itself, so when a calculator change runs the pane's height (`use-tools-native-pane-resize.native.ts`),
 * the glass, its edge and its shadow go with it, and the content is clipped to it, as web animates the pane's own
 * height. `behind` sits under the glass in the box (the results' lift), `under` inside it under the content
 * (the pinned fill).
 */
export const ToolsNativePane = ({
  resize,
  radius,
  behind,
  under,
  children,
}: {
  resize: ReturnType<typeof useToolsNativePaneResize>;
  radius: number;
  behind?: ReactNode;
  under?: ReactNode;
  children: ReactNode;
}) => (
  <Animated.View style={resize.boxStyle}>
    {behind}
    <GlassDeckSurface depth="mid" radius={radius} style={FILL}>
      {under}
      <View
        style={[FILL, { borderRadius: radius, overflow: resize.clipping ? 'hidden' : 'visible' }]}
      >
        <View ref={resize.contentRef} onLayout={resize.onContentLayout}>
          {children}
        </View>
      </View>
    </GlassDeckSurface>
  </Animated.View>
);
