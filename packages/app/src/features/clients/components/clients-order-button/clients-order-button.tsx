'use client';

import { Text } from 'react-native';
import { GdIcon, GdRoll } from '@gymos/ui';
import { GdPressable } from '../../../../glass-deck/gd-pressable/gd-pressable';
import { CLIENTS_ORDER, clientsSortName, type ClientsSort } from '../../clients-copy';
import { clientsText } from '../../clients-type';
import { useClientsOrderButton } from '../../use-clients-order-button';

/**
 * The order button (design.md 5.3, owner 2026-12-14): one word, "Urgent" or "A to Z", in a 44 px well at the end
 * of the search row. A press flips the order; the word rolls between the two. Its name says the order now and what
 * a press does.
 */
export const ClientsOrderButton = ({
  sort,
  rolls,
  onPress,
}: {
  sort: ClientsSort;
  /** False until the first answer: the word is set fresh, with no roll (7.1). */
  rolls: boolean;
  onPress: () => void;
}) => {
  const { ink, well } = useClientsOrderButton();
  const type = clientsText(13, 500);
  return (
    <GdPressable
      role="button"
      aria-label={clientsSortName(sort)}
      onPress={onPress}
      testID="clients-block-order"
      contentStyle={{
        height: 44,
        paddingStart: 10,
        paddingEnd: 12,
        borderRadius: 20,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        ...well,
      }}
    >
      <GdIcon name="sort" use="listStatus" color={ink} />
      <Text style={[type, { color: ink }]}>
        <GdRoll
          value={CLIENTS_ORDER[sort]}
          ready={rolls}
          anchor="end"
          style={type}
          lineHeight={20}
        />
      </Text>
    </GdPressable>
  );
};
