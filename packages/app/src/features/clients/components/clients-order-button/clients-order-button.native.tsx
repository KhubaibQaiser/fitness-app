import { GdIcon, GdRoll } from '@gymos/ui';
import { GdPressable } from '../../../../glass-deck/gd-pressable/gd-pressable';
import { CLIENTS_ORDER, clientsSortName, type ClientsSort } from '../../clients-copy';
import { clientsText } from '../../clients-type';
import { useClientsOrderButton } from '../../use-clients-order-button';

/**
 * Native order button (design.md 5.3): the roll is two stacked texts, so it stands beside the icon rather than
 * nested in a `Text`, and carries the ink itself. Web: `clients-order-button.tsx`.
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
      <GdRoll
        value={CLIENTS_ORDER[sort]}
        ready={rolls}
        style={{ ...clientsText(13, 500), color: ink }}
        lineHeight={20}
      />
    </GdPressable>
  );
};
