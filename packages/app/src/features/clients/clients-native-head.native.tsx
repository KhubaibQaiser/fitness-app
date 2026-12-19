import { View } from 'react-native';
import { GdFocusLens, GdListTray, gdPlateHeight } from '@gymos/ui';
import { ClientsChipNote } from './clients-chip-note';
import { clientsEmptyNote } from './clients-copy';
import { clientsNativeHead, type ClientsNativeShows } from './clients-native-list';
import { ClientsTitleRow } from './clients-title-row';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The native roster's head (design.md 5.1, 5.4): the title row, the room the floating plate takes, and the
 * far-glass tray with the lens, laid from under the plate's gap down behind every row. A list's head is always
 * drawn, so the tray and the lens stay while the rows over them come and go. A bare column (states 6, 7) is the
 * title row alone; nobody in the answer (states 8 to 10) puts the note under the plate in the tray's place.
 */
export const ClientsNativeHead = ({
  m,
  shows,
}: {
  m: ClientsScreenModel;
  shows: ClientsNativeShows;
}) => {
  if (shows === 'note') return <ClientsTitleRow m={m} />;
  if (shows === 'chipNote')
    return (
      <View>
        <ClientsTitleRow m={m} />
        <View style={{ height: gdPlateHeight() }} />
        <ClientsChipNote
          m={m}
          note={clientsEmptyNote({ q: m.q, show: m.show, all: m.roster.counts?.all ?? 0 })}
        />
      </View>
    );
  const head = clientsNativeHead(m.layout);
  const loading = shows === 'loading';
  return (
    <View style={{ height: head.height }}>
      <ClientsTitleRow m={m} />
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: head.trayTop, start: 0, end: 0 }}
      >
        <GdListTray
          count={loading ? m.layout.loadingRows : m.roster.count}
          layout={m.layout.list}
          look={m.look}
        >
          {loading ? null : (
            <GdFocusLens index={m.lens} layout={m.layout.list} viewportHeight={m.layout.height} />
          )}
        </GdListTray>
      </View>
    </View>
  );
};
