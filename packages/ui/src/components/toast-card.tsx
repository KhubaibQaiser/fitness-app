'use client';

import type { ToastT } from '@tamagui/toast';
import type { ComponentType } from 'react';
import type { GlassSurfaceBaseProps } from '../glass-deck/glass-surface-base-types';
import { useGdColors } from '../glass-deck/use-gd-colors';
import { TOAST_LOOK, TOAST_STAY, toastMark, toastVariant } from './toast-layout';
import { ToastBadge } from './toast/toast-badge';
import { ToastButton } from './toast/toast-button';
import { ToastCheck } from './toast/toast-check';
import { toastContent } from './toast/toast-content';
import { ToastStayCard } from './toast/toast-stay-card';
import { ToastWords } from './toast/toast-words';

export type ToastSurface = ComponentType<Omit<GlassSurfaceBaseProps, 'look' | 'behind'>>;

type ToastCardProps = { item: ToastT; surface: ToastSurface; onClose: () => void };

/** The Glass Deck toast card. One look on web, iOS and Android (ADR-0030). */
export const ToastCard = ({ item, surface: Surface, onClose }: ToastCardProps) => {
  const c = useGdColors();
  const { title, detail, action, stay } = toastContent(item);
  const mark = toastMark(toastVariant(item.type));
  const twoLine = detail !== undefined;
  const ring =
    mark?.kind === 'badge' ? { color: c[mark.status], width: TOAST_LOOK.ring } : undefined;
  if (stay !== undefined)
    return (
      <Surface
        depth="near"
        radius={TOAST_LOOK.radius}
        ring={ring}
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: TOAST_LOOK.gap,
          paddingTop: TOAST_STAY.padTop,
          paddingBottom: TOAST_STAY.padBottom,
          paddingStart: TOAST_STAY.padStart,
          paddingEnd: TOAST_STAY.padEnd,
        }}
      >
        <ToastStayCard title={title} detail={detail} mark={mark} stay={stay} onClose={onClose} />
      </Surface>
    );
  return (
    <Surface
      depth="near"
      radius={TOAST_LOOK.radius}
      ring={ring}
      style={{
        flexDirection: 'row',
        alignItems: twoLine ? 'flex-start' : 'center',
        gap: TOAST_LOOK.gap,
        minHeight: TOAST_LOOK.minHeight,
        paddingVertical: TOAST_LOOK.padY,
        paddingStart: mark === null ? TOAST_LOOK.padStartPlain : TOAST_LOOK.padStart,
        paddingEnd: TOAST_LOOK.padEnd,
      }}
    >
      {mark?.kind === 'check' ? <ToastCheck twoLine={twoLine} /> : null}
      {mark?.kind === 'badge' ? (
        <ToastBadge mark={mark} top={twoLine ? TOAST_LOOK.badge.twoLineTop : 0} />
      ) : null}
      <ToastWords title={title} detail={detail} />
      {action === undefined ? null : (
        <ToastButton
          label={action.label}
          onPress={() => {
            action.onPress();
            onClose();
          }}
        />
      )}
    </Surface>
  );
};
