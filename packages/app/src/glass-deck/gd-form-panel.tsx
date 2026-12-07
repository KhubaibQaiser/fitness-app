'use client';

import { useRef, type ComponentRef } from 'react';
import { View, type ViewStyle } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_FORM } from '@gymos/ui';
import type { GdFormPanelProps } from './gd-form-panel-types';
import { useGdForwardedRef } from './use-gd-forwarded-ref';
import { useGdPanelExchange } from './use-gd-panel-exchange';
import { useGdPanelResize } from './use-gd-panel-resize';

const { panel: spec } = GD_FORM;

/** The doc's `overflow: clip` and `tabindex="-1"`: web-only, so outside React Native's types. */
const CLIP = { overflow: 'clip' } as unknown as ViewStyle;
const SCRIPT_FOCUS = { tabIndex: -1 } as object;

/**
 * Web: one sheet of mid glass that holds a form and changes size as one object (shared design.md 9.10): radius
 * 28, padding 12, an 8 px gap between blocks, clipping its content, focusable by script only and labelled by
 * the screen's heading. Any change in what it holds resizes it on the layout spring; a change of `contentKey`
 * exchanges the content. Native: `.native.tsx`.
 */
export const GdFormPanel = ({
  contentKey,
  direction = 1,
  labelledBy,
  ready = true,
  panelRef,
  children,
}: GdFormPanelProps) => {
  const panel = useGdForwardedRef(panelRef, 'GdFormPanel');
  const content = useRef<ComponentRef<typeof View>>(null);
  const exchange = useGdPanelExchange(contentKey, direction, ready, children);
  useGdPanelResize(panel, content, contentKey, ready);
  return (
    <View
      ref={panel}
      aria-labelledby={labelledBy}
      {...SCRIPT_FOCUS}
      style={{ borderRadius: spec.radius }}
    >
      <GlassDeckSurface
        depth="mid"
        radius={spec.radius}
        style={{ height: '100%', padding: spec.padding, ...CLIP }}
      >
        <View key={contentKey} ref={exchange.arrive}>
          <View ref={content} style={{ gap: spec.gap, minWidth: 0 }}>
            {children}
          </View>
        </View>
        {exchange.leaving === null ? null : (
          <View
            key={exchange.leaving.key}
            ref={exchange.out}
            pointerEvents="none"
            aria-hidden
            style={{
              position: 'absolute',
              start: spec.padding,
              end: spec.padding,
              top: spec.padding,
              gap: spec.gap,
            }}
          >
            {exchange.leaving.node}
          </View>
        )}
      </GlassDeckSurface>
    </View>
  );
};
