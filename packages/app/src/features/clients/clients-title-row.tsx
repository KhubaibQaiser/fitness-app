'use client';

import { Text, View } from 'react-native';
import { GLASS_DECK_COLORS } from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';
import { CLIENTS_WORDS } from './clients-copy';
import { ClientsNewButton } from './clients-new-button';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The title row (design.md 5.1): "Clients" and "New client". It scrolls away with the list. With no roster to
 * show (first run, error) the title stands alone: the note's own button does the job.
 */
export const ClientsTitleRow = ({ m, bare }: { m: ClientsScreenModel; bare: boolean }) => {
  const phone = m.layout.list === 'phone';
  return (
    <View
      style={{
        height: m.layout.titleHeight,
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
      {bare ? null : <ClientsNewButton look={m.look} theme={m.theme} onPress={m.onNew} />}
    </View>
  );
};
