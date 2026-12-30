import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_FORM } from '@gymos/ui';
import { GdPanelLeaving } from './components/gd-panel-leaving.native';
import type { GdFormPanelProps } from './gd-form-panel-types';
import { useGdPanel } from './use-gd-panel.native';

const { panel: spec } = GD_FORM;

/**
 * Native: the form panel (shared design.md 9.10): an `Animated.View` whose height is a shared value set from
 * `onLayout` of the incoming content, mid glass inside it, the new content keyed with `entering` and the old
 * one on its way out, both in absolute layers at the panel's padding. The panel is not focusable by script on
 * native (`panelRef` is for the web). Web: `gd-form-panel.tsx`.
 */
export const GdFormPanel = ({
  contentKey,
  direction = 1,
  labelledBy,
  ready = true,
  children,
}: GdFormPanelProps) => {
  const p = useGdPanel(contentKey, direction, ready, children);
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
        {/* Measured out of the flow, as Reanimated's accordion example measures its body: an absolute box with
            no bottom or height takes its content's own height, so the panel's animated height never feeds back
            into what is measured (#549). Before the first measure it is in the flow, at the same place. */}
        <Animated.View
          key={contentKey}
          {...(p.entering === undefined ? {} : { entering: p.entering })}
          onLayout={p.onContentLayout}
          style={
            p.measured
              ? {
                  position: 'absolute',
                  start: spec.padding,
                  end: spec.padding,
                  top: spec.padding,
                  gap: spec.gap,
                }
              : { margin: spec.padding, gap: spec.gap }
          }
        >
          {children}
        </Animated.View>
        {p.leaving === null ? null : (
          <GdPanelLeaving
            key={p.leaving.key}
            contentKey={p.leaving.key}
            outTo={p.outTo}
            onLeft={p.onLeft}
          >
            {p.leaving.node}
          </GdPanelLeaving>
        )}
      </GlassDeckSurface>
    </Animated.View>
  );
};
