'use client';

import { Text, View } from 'react-native';
import { GLASS_DECK_COLORS } from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';
import { CLIENTS_WORDS } from './clients-copy';
import { clientsTitleHeight } from './clients-layout';
import { ClientsNewButton } from './clients-new-button';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The title row (design.md 5.1): "Clients" and "New client". It scrolls away with the list. On a first run the
 * title stands alone (the note's own button does the job); a failed load keeps "New client".
 */
export const ClientsTitleRow = ({ m }: { m: ClientsScreenModel }) => {
  const phone = m.layout.list === 'phone';
  return (
    <View
      style={{
        height: clientsTitleHeight(m.layout, !m.firstRun),
        paddingBottom: phone ? 12 : 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <Text
        role="heading"
        aria-level={1}
        numberOfLines={1}
        style={[gdText('screenTitle', m.layout.bp), { color: GLASS_DECK_COLORS[m.theme].inkSky }]}
      >
        {CLIENTS_WORDS.title}
      </Text>
      {m.firstRun ? null : <ClientsNewButton look={m.look} theme={m.theme} onPress={m.onNew} />}
    </View>
  );
};
