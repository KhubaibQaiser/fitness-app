import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_FORM } from '@gymos/ui';
import type { GdFormPanelProps } from './gd-form-panel-types';
import { useGdPanel } from './use-gd-panel.native';

const { panel: spec } = GD_FORM;

/**
 * Native: the form panel (shared design.md 9.10): an `Animated.View` whose height is a shared value set from
 * `onLayout` of the incoming content, mid glass inside it, two keyed children with `exiting` and `entering`.
 * The panel is not focusable by script on native (`panelRef` is for the web). Web: `gd-form-panel.tsx`.
 */
export const GdFormPanel = ({
  contentKey,
  direction = 1,
  labelledBy,
  ready = true,
  children,
}: GdFormPanelProps) => {
  const p = useGdPanel(direction, ready);
  return (
    <Animated.View
      aria-labelledby={labelledBy}
      style={[{ borderRadius: spec.radius }, p.heightStyle]}
    >
      <GlassDeckSurface
        depth="mid"
        radius={spec.radius}
        style={{ height: '100%', overflow: 'hidden' }}
      >
        <View style={{ padding: spec.padding }}>
          <Animated.View
            key={contentKey}
            entering={p.entering}
            {...(p.exiting === undefined ? {} : { exiting: p.exiting })}
            onLayout={p.onContentLayout}
            style={{ gap: spec.gap, flexShrink: 0 }}
          >
            {children}
          </Animated.View>
        </View>
      </GlassDeckSurface>
    </Animated.View>
  );
};
