'use client';

import { View as RnView, Text } from 'react-native';
import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { cssBezier, GD_SHEET } from '@gymos/ui';
import type { GdSheetProps } from './gd-sheet-types';
import { gdWebStyle } from './gd-web-style';
import { useGdSheet } from './use-gd-sheet';
import { useGdSheetFocus } from './use-gd-sheet-focus';

const { phone, desktop } = GD_SHEET;

/**
 * Web: the sheet (shared design.md 9.6): near glass floating over a scrim, a modal dialog. A bottom sheet below
 * 1024, a right-hand panel from there. Escape or a tap on the scrim closes it, Tab stays inside, focus goes to the
 * first field 60 ms after opening and back to the opener on close. The screen behind should be `inert` while it is
 * open (the screen owns that). Native: `.native.tsx`.
 */
export const GdSheet = ({ open, onClose, title, hint, initialFocus, children }: GdSheetProps) => {
  const s = useGdSheet({ open });
  const { ref } = useGdSheetFocus({
    open,
    onClose,
    ...(initialFocus === undefined ? {} : { initialFocus }),
  });
  if (!s.mounted) return null;
  const phoneLayout = s.layout === 'phone';
  const { transformMs, opacityMs, bezier, moves } = s.motion;
  const waits = phoneLayout ? `translateY(${phone.waitsY}px)` : `translateX(${desktop.waitsX}px)`;
  return (
    <>
      <View
        aria-hidden
        onPress={onClose}
        style={gdWebStyle({
          position: 'fixed',
          inset: 0,
          zIndex: GD_SHEET.scrim.zIndex,
          backgroundColor: s.c.scrim,
          opacity: s.shown ? 1 : 0,
          transition: `opacity ${s.reduced ? opacityMs : GD_SHEET.scrim.ms}ms ease`,
        })}
      />
      <View
        ref={ref}
        role="dialog"
        aria-modal
        aria-labelledby={s.titleId}
        {...(hint === undefined ? {} : { 'aria-describedby': s.hintId })}
        tabIndex={-1}
        style={gdWebStyle({
          position: 'fixed',
          zIndex: GD_SHEET.zIndex,
          overflow: 'auto',
          opacity: s.shown ? 1 : 0,
          transform: moves && !s.shown ? waits : 'none',
          transition: `transform ${transformMs}ms ${cssBezier(bezier)}, opacity ${opacityMs}ms ease`,
          ...(phoneLayout
            ? {
                start: phone.side,
                end: phone.side,
                bottom: `calc(env(safe-area-inset-bottom) + ${phone.bottom}px)`,
                maxWidth: phone.maxWidth,
                maxHeight: `calc(100% - env(safe-area-inset-top) - ${phone.topClear}px)`,
                marginInline: 'auto',
              }
            : {
                top: desktop.edge,
                end: desktop.edge,
                bottom: desktop.edge,
                width: s.layout === 'compact' ? desktop.widthCompact : desktop.width,
              }),
        })}
      >
        <GlassDeckSurface depth="near" radius={GD_SHEET.radius} style={{ flexGrow: 1 }}>
          <RnView style={{ padding: phoneLayout ? phone.padding : desktop.padding, flexGrow: 1 }}>
            <Text nativeID={s.titleId} style={[s.text.title, { color: s.c.ink }]}>
              {title}
            </Text>
            {hint === undefined ? null : (
              <Text nativeID={s.hintId} style={[s.text.hint, { color: s.c.ink2 }]}>
                {hint}
              </Text>
            )}
            {children}
          </RnView>
        </GlassDeckSurface>
      </View>
    </>
  );
};
