'use client';

import { useRef, type ComponentRef } from 'react';
import { View, type ViewStyle } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_FORM } from '@gymos/ui';
import type { GdFormPanelProps } from './gd-form-panel-types';
import { GD_FORM_PANEL_STYLE_HREF, gdFormPanelWebCss } from './gd-form-panel-web-css';
import { GdPanelContent } from './gd-panel-content';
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
  cover,
  children,
}: GdFormPanelProps) => {
  const panel = useGdForwardedRef(panelRef, 'GdFormPanel');
  const content = useRef<ComponentRef<typeof View>>(null);
  const exchange = useGdPanelExchange(contentKey, direction, ready);
  useGdPanelResize(panel, content, contentKey, ready);
  return (
    <View
      ref={panel}
      role="group"
      aria-labelledby={labelledBy}
      {...SCRIPT_FOCUS}
      style={{ borderRadius: spec.radius }}
    >
      <style href={GD_FORM_PANEL_STYLE_HREF} precedence="default">
        {gdFormPanelWebCss()}
      </style>
      <GlassDeckSurface
        depth="mid"
        radius={spec.radius}
        className="gd-panel-face"
        style={{ height: '100%', padding: spec.padding, ...CLIP }}
      >
        <GdPanelContent
          key={contentKey}
          contentKey={contentKey}
          arrive={exchange.arrive}
          content={content}
          onLeave={exchange.onLeave}
        >
          {children}
        </GdPanelContent>
        <View
          ref={exchange.leave}
          pointerEvents="none"
          aria-hidden
          style={{
            position: 'absolute',
            start: spec.padding,
            end: spec.padding,
            top: spec.padding,
          }}
        />
        {cover === undefined ? null : (
          <View
            pointerEvents="none"
            style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }}
          >
            {cover}
          </View>
        )}
      </GlassDeckSurface>
    </View>
  );
};
