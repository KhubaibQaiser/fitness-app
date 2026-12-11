'use client';

import { ScrollView, View, type ViewStyle } from 'react-native';
import { View as Box } from 'tamagui';
import { GD_LIST, GD_MS, GD_OPEN_MOVE, GD_SEARCH } from '@gymos/ui';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { ClientsChipNote } from './clients-chip-note';
import { clientsEmptyNote } from './clients-copy';
import { ClientsPlate } from './clients-plate';
import { ClientsScrubber } from './clients-scrubber';
import { ClientsSortLine } from './clients-sort-line';
import { ClientsTitleRow } from './clients-title-row';
import { ClientsTray } from './clients-tray';
import { CLIENTS_STYLE_HREF, clientsRingClass, clientsWebCss } from './clients-web-css';
import { CLIENTS_COLUMN_ID } from './use-clients-keys';
import type { ClientsScreenModel } from './use-clients-screen';

// Web: the tray does not chain its overscroll to the page (design.md 3.1); not a React Native style.
const CONTAIN = { overscrollBehavior: 'contain' } as unknown as ViewStyle;

/**
 * The roster column (design.md 3.1, 3.2, 4), with the scrubber beside its list. Under 1024: one scroller holding
 * the title row, the search plate (which pins) and the list. Desktop (ruled 2026-12-10, as Today's rail): the
 * title row, the plate and the sort line stay, and the tray scrolls in its own box under them, clipped to the
 * tray's radius. With no roster to show (first run, error) only the title row is here; the screen draws the note.
 */
export const ClientsColumn = ({ m, bare }: { m: ClientsScreenModel; bare: boolean }) => {
  const { layout, roster } = m;
  const empty = !roster.loading && roster.count === 0;
  const note =
    empty && !bare
      ? clientsEmptyNote({ q: m.q, show: m.show, all: roster.counts?.all ?? 0 })
      : null;
  const listed = !bare && note === null;
  const sortLine = listed ? (
    <ClientsSortLine sort={m.sort} theme={m.theme} rolls={m.listKey !== null} onPress={m.onSort} />
  ) : null;
  const scroll = {
    ref: m.refs.scroller,
    onScroll: m.onScroll,
    onLayout: m.onLayout,
    scrollEventThrottle: 16,
  } as const;
  return (
    <Box
      className={clientsRingClass(m.theme)}
      // Phone: while a client is open the column is faded out and held inert (shared 9.20). Desktop: it stays
      // as it is beside the page (client page design.md 3.2, 7.2).
      id={CLIENTS_COLUMN_ID}
      style={{
        position: 'absolute',
        top: layout.top,
        start: layout.start,
        width: layout.width,
        bottom: 0,
        opacity: m.away && !m.desktop ? 0 : 1,
        transition: `opacity ${m.reduced ? GD_MS.reduced : GD_OPEN_MOVE.listFadeMs}ms ${m.reduced ? 'linear' : 'ease'}`,
      }}
    >
      <style href={CLIENTS_STYLE_HREF} precedence="default">
        {clientsWebCss()}
      </style>
      {m.desktop ? (
        <>
          <View ref={m.refs.head as never}>
            <ClientsTitleRow m={m} />
            {bare ? null : <ClientsPlate m={m} />}
            {sortLine}
          </View>
          {listed ? (
            <ScrollView
              {...scroll}
              showsVerticalScrollIndicator={false}
              style={[
                { flex: 1, marginBottom: layout.padBottom, borderRadius: GD_LIST.tray.radius },
                CONTAIN,
              ]}
            >
              <ClientsTray m={m} />
            </ScrollView>
          ) : note === null ? null : (
            <ClientsChipNote m={m} note={note} />
          )}
        </>
      ) : (
        <GdScreenScroll
          {...scroll}
          pinned={!bare && m.pinned}
          pinRadius={GD_SEARCH.plate.radius}
          stickyHeaderIndices={bare ? [] : [1]}
          keyboardShouldPersistTaps="handled"
        >
          <ClientsTitleRow m={m} />
          {bare ? null : <ClientsPlate m={m} />}
          {bare ? null : note === null ? (
            <View>
              {sortLine}
              <ClientsTray m={m} />
            </View>
          ) : (
            <ClientsChipNote m={m} note={note} />
          )}
        </GdScreenScroll>
      )}
      {listed ? <ClientsScrubber m={m} /> : null}
    </Box>
  );
};
