'use client';

import { Text, View } from 'react-native';
import type { RosterRow } from '@gymos/contracts';
import { GD_LIST, GdListRow, gdRowHeight, GdWaitingRow, GLASS_DECK_COLORS } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { CLIENTS_WORDS, clientsRowView } from './clients-copy';
import { clientsText } from './clients-type';
import { clientsRowDomId } from './use-clients-keys';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * One place in the roster (design.md 5.4): the client's row, a waiting row while its page is on its way, or,
 * for the first row of a page that failed and every sixth after it, "Couldn't load more." with "Try again"
 * (6, "Not drawn"); that page's other rows wait without breathing.
 */
export const ClientsRow = ({
  m,
  index,
  row,
  arrive,
  retry,
  still,
  boxRef,
}: {
  m: ClientsScreenModel;
  index: number;
  row: RosterRow | null;
  /** Its page landed over a waiting row: fade in. */
  arrive: boolean;
  /** Its page failed and this row carries the message. */
  retry: (() => void) | null;
  /** Its page failed: it does not breathe. */
  still: boolean;
  boxRef: ((node: unknown) => void) | undefined;
}) => {
  const layout = m.layout.list;
  if (row === null) {
    if (retry === null) return <GdWaitingRow layout={layout} still={still} />;
    const c = GLASS_DECK_COLORS[m.theme];
    return (
      <View
        role="listitem"
        style={{
          height: gdRowHeight(layout),
          paddingHorizontal: GD_LIST.row.padEnd,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <Text role="status" style={[clientsText(13, 400), { color: c.ink2 }]}>
          {CLIENTS_WORDS.moreFailed}
        </Text>
        <GdPressable role="button" onPress={retry} hitSlopY={12} contentStyle={{ borderRadius: 8 }}>
          <Text style={[clientsText(13, 500), { color: c.inkSky }]}>{CLIENTS_WORDS.retry}</Text>
        </GdPressable>
      </View>
    );
  }
  const view = clientsRowView(row, m.today);
  return (
    <View
      ref={boxRef}
      nativeID={clientsRowDomId(index)}
      role="listitem"
      aria-posinset={index + 1}
      aria-setsize={m.roster.count}
      aria-current={m.selected === index ? 'true' : undefined}
      onPointerDown={() => m.onRowDown(index)}
      onPointerUp={m.onRowUp}
      onPointerCancel={m.onRowUp}
      onPointerLeave={m.onRowUp}
    >
      <GdListRow
        name={row.name}
        statusKind={view.kind}
        statusText={view.statusText}
        {...(view.figure === undefined ? {} : { figure: view.figure })}
        layout={layout}
        selected={m.selected === index}
        onLens={m.lens === index}
        look={m.look}
        arrive={arrive}
        accessibilityLabel={view.label}
        onPress={() => m.onRow(index)}
      />
    </View>
  );
};
