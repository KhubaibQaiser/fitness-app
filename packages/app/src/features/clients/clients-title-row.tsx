'use client';

import { Text, View } from 'react-native';
import { GD_BUTTON, GLASS_DECK_COLORS } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { gdText } from '../../glass-deck/gd-text';
import { CLIENTS_WORDS } from './clients-copy';
import { clientsTitleHeight } from './clients-layout';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The title row (design.md 5.1): "Clients" and "New client", the screen's primary at the shared button's
 * header size. On the phone it scrolls away with the list. From 1024 it is the shell's page header (shared
 * 9.33): the 48/52 title from the top of a 76 px block, where Today's is, and the button centred on the
 * title's line. On a first run the title stands alone (the note's own button does the job); a failed load
 * keeps "New client".
 */
export const ClientsTitleRow = ({ m }: { m: ClientsScreenModel }) => {
  const phone = m.layout.list === 'phone';
  return (
    <View
      testID="clients-block-title"
      style={{
        height: clientsTitleHeight(m.layout, !m.firstRun),
        paddingBottom: phone ? 12 : 0,
        flexDirection: 'row',
        alignItems: phone ? 'center' : 'flex-start',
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
      {m.firstRun ? null : (
        // Desktop: centred on the title's 52 px line (6 down). The phone's column starts at the button's top
        // edge and cuts the touch above it, so 4 below makes the 44; desktop has 2 above and below.
        <View style={{ height: GD_BUTTON.header.height, marginTop: phone ? 0 : 6 }}>
          <GdButton
            kind="header"
            label={CLIENTS_WORDS.newClient}
            icon="plus"
            role="link"
            hitSlopY={phone ? 4 : 2}
            onPress={m.onNew}
          />
        </View>
      )}
    </View>
  );
};
