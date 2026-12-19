import { Text, View } from 'react-native';
import { GD_LIST } from '@gymos/ui';
import { CLIENTS_WORDS } from './clients-copy';
import { clientsText } from './clients-type';
import type { ClientsScreenModel } from './use-clients-screen';

/** "End of the list" under the tray (design.md 5.4), and the room that keeps the last row clear of the dock (4). */
export const ClientsNativeEnd = ({ m }: { m: ClientsScreenModel }) => (
  <View
    style={{
      paddingTop: GD_LIST.tray.padY + 16,
      paddingBottom: m.layout.padBottom,
      alignItems: 'center',
    }}
  >
    <Text style={[clientsText(13, 400), { color: m.c.ink2 }]}>{CLIENTS_WORDS.end}</Text>
  </View>
);
