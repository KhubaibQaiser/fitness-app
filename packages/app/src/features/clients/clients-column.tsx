'use client';

import { ScrollView, View, type ViewStyle } from 'react-native';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdSearchPlate } from '../../glass-deck/gd-search-plate';
import { CLIENTS_CHIPS, CLIENTS_WORDS, clientsEmptyNote } from './clients-copy';
import { ClientsScrubber } from './clients-scrubber';
import { ClientsSortLine } from './clients-sort-line';
import { ClientsTitleRow } from './clients-title-row';
import { ClientsTray } from './clients-tray';
import type { ClientsScreenModel } from './use-clients-screen';

// Web: the list does not chain its overscroll to the page (design.md 3.1); not a React Native style.
const CONTAIN = { overscrollBehavior: 'contain' } as unknown as ViewStyle;

/**
 * The roster column (design.md 3.1, 3.2, 4): one scroller holding the title row, the search plate (which pins)
 * and the list, with the scrubber beside it. With no roster to show (first run, error) only the title is here;
 * the screen draws the note.
 */
export const ClientsColumn = ({ m, bare }: { m: ClientsScreenModel; bare: boolean }) => {
  const { layout, roster } = m;
  const empty = !roster.loading && roster.count === 0;
  const note =
    empty && !bare
      ? clientsEmptyNote({ q: m.q, show: m.show, all: roster.counts?.all ?? 0 })
      : null;
  const act = { clear: () => m.onType(''), all: () => m.onChip('all') } as const;
  return (
    <View
      style={{
        position: 'absolute',
        top: layout.top,
        start: layout.start,
        width: layout.width,
        bottom: 0,
      }}
    >
      <ScrollView
        ref={m.refs.scroller}
        onScroll={m.onScroll}
        onLayout={m.onLayout}
        scrollEventThrottle={16}
        stickyHeaderIndices={bare ? [] : [1]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={[{ flex: 1, borderTopStartRadius: 24, borderTopEndRadius: 24 }, CONTAIN]}
        contentContainerStyle={{ paddingBottom: layout.padBottom }}
      >
        <ClientsTitleRow m={m} bare={bare} />
        {bare ? null : (
          <GdSearchPlate
            look={m.look}
            value={m.typed}
            onChangeText={m.onType}
            onSubmit={m.onSubmit}
            listId="clients-list"
            inputRef={m.refs.search}
            chips={CLIENTS_CHIPS.map((chip) => ({
              id: chip.key,
              label: chip.label,
              count: roster.counts?.[chip.count] ?? 0,
            }))}
            chip={m.show}
            onChip={m.onChip}
            chipsLabel={CLIENTS_WORDS.chips}
            pinned={m.pinned}
            busy={roster.loading}
          />
        )}
        {bare ? null : note === null ? (
          <View>
            <ClientsSortLine
              sort={m.sort}
              theme={m.theme}
              rolls={m.listKey !== null}
              onPress={m.onSort}
            />
            <ClientsTray m={m} />
          </View>
        ) : (
          <View style={{ minHeight: 300 }}>
            <GdEmptyNote
              icon={note.icon}
              title={note.title}
              line={note.body}
              action={{
                label: note.action.label,
                onPress: note.action.does === 'clear' ? act.clear : act.all,
              }}
            />
          </View>
        )}
      </ScrollView>
      {bare || note !== null ? null : <ClientsScrubber m={m} />}
    </View>
  );
};
