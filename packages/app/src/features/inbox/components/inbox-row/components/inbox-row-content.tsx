'use client';

import { Text, View, type TextStyle } from 'react-native';
import {
  GdAvatarToken,
  GdIcon,
  gdVar,
  type GdColors,
  type GdListLayout,
  type GlassLook,
} from '@gymos/ui';
import type { InboxNotice } from '../../../inbox-copy';
import { inboxText } from '../../../inbox-type';

/** Sets the element's tooltip: React Native's Text has no `title` (5.5: the full name, the full time). */
const titled = (title: string) => (node: unknown) => {
  if (node instanceof HTMLElement) node.setAttribute('title', title);
};

const wrap: TextStyle & { overflowWrap: 'anywhere' } = { overflowWrap: 'anywhere' };

/**
 * What a notice row draws (design.md 5.5, shared 9.28): the disc, the name, the status line, the action line and
 * the time. Phone: the name and time on one line, the status (wrapping) and the action under them. Desktop: one
 * line of columns, name over status, then the action, then the time in a 104 px column. Unread and read differ
 * in colour and weight, each change over 240 ms after the row's `delay` (7.4, 7.5); on the lens every text is
 * `ink`, an unread flag or overdue status keeping its colour in light (dark: its icon only).
 */
export const InboxRowContent = ({
  n,
  layout,
  c,
  look,
  onLens,
  delay,
  reduced,
}: {
  n: InboxNotice;
  layout: GdListLayout;
  c: GdColors;
  look: GlassLook;
  onLens: boolean;
  delay: number;
  reduced: boolean;
}) => {
  const desktop = layout === 'desktop';
  const ms = reduced ? 120 : 240;
  const wait = reduced ? 0 : delay;
  const fade: TextStyle & { transition: string } = {
    transition: `color ${ms}ms ${wait}ms, font-weight ${ms}ms ${wait}ms`,
  };
  const strong = n.family !== 'draft';
  const kind = n.family === 'flag' ? c.flag : c.over;
  // On the lens an unread flag or overdue status keeps its kind colour in light and turns `ink` in dark: a variable.
  const statusColor = onLens
    ? n.unread && strong
      ? gdVar(n.family === 'flag' ? 'statusLensFlag' : 'statusLensOver')
      : c.ink
    : n.unread && strong
      ? kind
      : c.ink2;
  const iconColor = onLens && !(n.unread && strong) ? c.ink : n.unread && strong ? kind : c.ink2;
  const name = (
    <Text
      ref={titled(n.name)}
      numberOfLines={1}
      style={[
        inboxText(16, n.unread ? 650 : 500),
        { color: onLens ? c.ink : n.unread ? c.inkSky : c.ink2, flexShrink: 1 },
        fade,
      ]}
    >
      {n.name}
    </Text>
  );
  const time = (
    <Text
      ref={titled(n.full)}
      numberOfLines={1}
      style={[
        inboxText(14, 400),
        { color: onLens ? c.ink : c.ink2 },
        desktop ? { width: 104, paddingEnd: 24, textAlign: 'right' } : null,
      ]}
    >
      {n.time}
    </Text>
  );
  const status = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 6,
        paddingEnd: desktop ? 0 : 20,
      }}
    >
      <View style={{ marginTop: 3 }}>
        <GdIcon name={n.icon} use="listStatus" color={iconColor} />
      </View>
      <Text
        style={[
          inboxText(14, strong ? 500 : 400),
          { color: statusColor, flexShrink: 1, minWidth: 0 },
          wrap,
          fade,
        ]}
      >
        {n.status}
      </Text>
    </View>
  );
  const action = (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 6 },
        desktop ? { marginStart: 12, marginEnd: 4 } : { marginTop: 4, alignSelf: 'flex-start' },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[inboxText(14, 500), { color: onLens || n.unread ? c.ink : c.ink2 }, fade]}
      >
        {n.action}
      </Text>
      <GdIcon name="rightArrow" use="listStatus" color={onLens || n.unread ? c.ink : c.ink2} />
    </View>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: desktop ? 'center' : 'flex-start',
        gap: 12,
        minHeight: desktop ? 56 : 68,
        paddingVertical: desktop ? 8 : 14,
        paddingStart: 12,
        paddingEnd: 16,
      }}
    >
      <GdAvatarToken name={n.name} size="row" state="todo" look={look} />
      {desktop ? (
        <>
          <View style={{ flex: 1, minWidth: 0 }}>
            {name}
            {status}
          </View>
          {action}
          {time}
        </>
      ) : (
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
            {name}
            {time}
          </View>
          {status}
          {action}
        </View>
      )}
    </View>
  );
};
