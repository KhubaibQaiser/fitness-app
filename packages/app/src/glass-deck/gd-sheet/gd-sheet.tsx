'use client';

import { useRef } from 'react';
import { View as RnView, Text, type ViewStyle } from 'react-native';
import { View, type TamaguiElement } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { cssBezier, GD_SHEET, GdIcon } from '@gymos/ui';
import { GdPressable } from '../gd-pressable/gd-pressable';
import { gdWebStyle } from '../gd-web-style';
import type { GdSheetProps } from './gd-sheet-types';
import { useGdSheet } from './use-gd-sheet';
import { useGdSheetFocus } from './use-gd-sheet-focus';
import { useGdSheetHeldKey } from './use-gd-sheet-held-key';
import { useGdSheetInert } from './use-gd-sheet-inert';
import { useGdSheetPause } from './use-gd-sheet-pause';

const { phone, desktop } = GD_SHEET;

/**
 * Web: the sheet (shared design.md 9.6): near glass floating over a scrim, a modal dialog. A bottom sheet below
 * 1024, a right-hand panel from there. Everything behind it is inert while it is open. Escape or a tap on the scrim
 * closes it, Tab stays inside, focus goes to the first field 60 ms after opening and back to the opener on close.
 * The glass itself carries the position, the fade and the move (as the prototype's `.sheet` does), so its blur and its
 * shadow are never inside a faded or clipping parent; the content scrolls in its own box. Native: `.native.tsx`.
 */
export const GdSheet = ({
  open,
  dimmed = false,
  onClose,
  title,
  titleMark,
  hint,
  isQuestion = false,
  noteId,
  wide = false,
  closeName,
  initialFocus,
  returnFocus,
  pinnedFoot = false,
  children,
}: GdSheetProps) => {
  const s = useGdSheet({ open, dimmed });
  const hostRef = useGdSheetInert(open);
  const { ref } = useGdSheetFocus({
    open,
    onClose,
    ...(initialFocus === undefined ? {} : { initialFocus }),
    ...(returnFocus === undefined ? {} : { returnFocus }),
  });
  useGdSheetHeldKey(ref, open && isQuestion);
  const scrimRef = useRef<TamaguiElement | null>(null);
  useGdSheetPause(scrimRef, open && isQuestion);
  if (!s.mounted) return null;
  const phoneLayout = s.layout === 'phone';
  const size = wide ? desktop.wide : desktop;
  const { transformMs, opacityMs, bezier, moves } = s.motion;
  // Web-only keys (`position: fixed`, `transition`, calc and env lengths) that React Native's style type does not list.
  const glass = {
    position: 'fixed',
    zIndex: GD_SHEET.zIndex,
    opacity: s.shown ? 1 : 0,
    transform: moves && !s.shown ? s.waits : 'none',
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
          width: s.layout === 'compact' ? size.widthCompact : size.width,
        }),
  } as unknown as ViewStyle;
  return (
    <View ref={hostRef} style={gdWebStyle({ display: 'contents' })}>
      <View
        aria-hidden
        ref={scrimRef}
        onPress={onClose}
        style={gdWebStyle({
          position: 'fixed',
          inset: 0,
          zIndex: GD_SHEET.scrim.zIndex,
          backgroundColor: s.c.scrim,
          opacity: s.scrimShown && (phoneLayout || !wide) ? 1 : 0,
          transition: `opacity ${s.reduced ? opacityMs : GD_SHEET.scrim.ms}ms ease`,
        })}
      />
      <GlassDeckSurface depth="near" radius={GD_SHEET.radius} style={glass}>
        <View
          ref={ref}
          role={isQuestion ? 'alertdialog' : 'dialog'}
          aria-modal
          aria-hidden={!open || undefined}
          aria-labelledby={s.titleId}
          {...(hint === undefined
            ? {}
            : { 'aria-describedby': noteId === undefined ? s.hintId : `${s.hintId} ${noteId}` })}
          tabIndex={-1}
          style={gdWebStyle({
            flexGrow: 1,
            flexShrink: 1,
            minHeight: 0,
            overflowY: 'auto',
            outlineStyle: 'none',
            padding: phoneLayout ? phone.padding : desktop.padding,
          })}
        >
          {titleMark !== undefined ? (
            <RnView
              nativeID={s.titleId}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <Text style={[s.text.title, { color: s.c.ink, flexShrink: 1 }]}>{title}</Text>
              {titleMark}
            </RnView>
          ) : closeName === undefined ? (
            <Text nativeID={s.titleId} style={[s.text.title, { color: s.c.ink }]}>
              {title}
            </Text>
          ) : (
            // The title and its close button (Tools 5.11, `sh-h`): the button sits 8 into the padding.
            <RnView
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginTop: -8,
                marginEnd: -8,
                marginBottom: 8,
              }}
            >
              <Text nativeID={s.titleId} style={[s.text.title, { color: s.c.ink }]}>
                {title}
              </Text>
              <GdPressable
                role="button"
                aria-label={closeName}
                fill
                onPress={onClose}
                style={{ width: 44, height: 44, borderRadius: 22 }}
                contentStyle={{ alignItems: 'center', justifyContent: 'center', borderRadius: 22 }}
              >
                <GdIcon name="x" color={s.c.ink} />
              </GdPressable>
            </RnView>
          )}
          {hint === undefined ? null : (
            <Text
              nativeID={s.hintId}
              style={[s.text.hint, { color: s.c.ink2, marginTop: GD_SHEET.hintGap }]}
            >
              {hint}
            </Text>
          )}
          {/* Grows in the full-height desktop sheet, so a screen can hold its buttons at the foot. */}
          <RnView
            style={pinnedFoot ? { flexGrow: 1, flexShrink: 1, minHeight: 0 } : { flexGrow: 1 }}
          >
            {children}
          </RnView>
        </View>
      </GlassDeckSurface>
    </View>
  );
};
