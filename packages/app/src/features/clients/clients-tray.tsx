'use client';

import { Text, View } from 'react-native';
import { GdFocusLens, GdListTray, gdRowHeight, GdWaitingRow, GLASS_DECK_COLORS } from '@gymos/ui';
import { CLIENTS_WORDS } from './clients-copy';
import { CLIENTS_MOTION } from './clients-motion';
import { ClientsRow } from './clients-row';
import { clientsText } from './clients-type';
import { CLIENTS_LIST_ID } from './use-clients-keys';
import type { ClientsScreenModel } from './use-clients-screen';
import { useClientsTray } from './use-clients-tray';

/**
 * The roster (design.md 5.4): the far-glass tray, the lens under the row in focus, the rows in view, and "End
 * of the list". Loading (state 1): the roster's own rows as waiting rows.
 */
export const ClientsTray = ({ m }: { m: ClientsScreenModel }) => {
  const layout = m.layout.list;
  const { places, register, list, end } = useClientsTray(m);
  if (m.roster.loading)
    return (
      <GdListTray count={m.layout.loadingRows} layout={layout} look={m.look}>
        {Array.from({ length: m.layout.loadingRows }, (_, i) => (
          <GdWaitingRow key={i} layout={layout} />
        ))}
      </GdListTray>
    );
  const count = m.roster.count;
  return (
    <>
      <GdListTray count={count} layout={layout} look={m.look}>
        <GdFocusLens index={m.lens} layout={layout} viewportHeight={m.layout.height} />
        <View
          ref={list as never}
          nativeID={CLIENTS_LIST_ID}
          role="list"
          aria-label={`Clients, ${count} shown`}
          style={{ opacity: m.slow ? CLIENTS_MOTION.slowAnswer.opacity : 1 }}
        >
          <View style={{ height: m.win.start * gdRowHeight(layout) }} />
          {places.map((p) => (
            <ClientsRow
              key={p.row === null ? `waiting-${p.index}` : p.row.id}
              m={m}
              index={p.index}
              row={p.row}
              arrive={p.arrive}
              retry={p.retry}
              still={p.still}
              boxRef={p.row === null ? undefined : register(p.row.id)}
            />
          ))}
        </View>
      </GdListTray>
      <View ref={end as never} style={{ paddingTop: 16, alignItems: 'center' }}>
        <Text style={[clientsText(13, 400), { color: GLASS_DECK_COLORS[m.theme].ink2 }]}>
          {CLIENTS_WORDS.end}
        </Text>
      </View>
    </>
  );
};
