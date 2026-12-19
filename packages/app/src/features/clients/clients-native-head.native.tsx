import { View } from 'react-native';
import { GdFocusLens, GdListTray } from '@gymos/ui';
import { clientsNativeHead } from './clients-native-list';
import { ClientsTitleRow } from './clients-title-row';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The native roster's head (design.md 5.1, 5.4): the title row, the room the floating plate takes, and the
 * far-glass tray with the lens, laid from under the plate's gap down behind every row. A list's head is always
 * drawn, so the tray and the lens stay while the rows over them come and go.
 */
export const ClientsNativeHead = ({ m }: { m: ClientsScreenModel }) => {
  const head = clientsNativeHead(m.layout);
  return (
    <View style={{ height: head.height }}>
      <ClientsTitleRow m={m} />
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: head.trayTop, start: 0, end: 0 }}
      >
        <GdListTray count={m.roster.count} layout={m.layout.list} look={m.look}>
          <GdFocusLens index={m.lens} layout={m.layout.list} viewportHeight={m.layout.height} />
        </GdListTray>
      </View>
    </View>
  );
};
