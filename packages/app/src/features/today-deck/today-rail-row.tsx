'use client';

import { memo } from 'react';
import { View } from 'react-native';
import { GD_LIST, GdListRow, gdRowOffset, type GlassLook } from '@gymos/ui';
import { KIND_COPY, tokenName } from './today-deck-copy';
import { daysText, type DeckClient } from './today-deck-data';

export type TodayRailRowProps = {
  client: DeckClient;
  index: number;
  count: number;
  isDone: boolean;
  current: boolean;
  quiet: boolean;
  look: GlassLook;
  register: (id: string) => (node: unknown) => void;
  onJump: (id: string) => void;
  /** Focus reached this row: the list keeps its neighbours drawn. */
  onFocusRow: (index: number) => void;
};

/**
 * One desktop list row, placed at its own offset in the tray so the list can draw only the rows in view
 * (O227). Memoised: a skip or a scroll re-renders only the rows whose props changed. The list item carries
 * its place in the whole list, so a screen reader still says "3 of 500" with most rows not drawn.
 */
export const TodayRailRow = memo(
  ({
    client: c,
    index,
    count,
    isDone,
    current,
    quiet,
    look,
    register,
    onJump,
    onFocusRow,
  }: TodayRailRowProps) => (
    <View
      ref={register(c.id)}
      role="listitem"
      onFocus={() => onFocusRow(index)}
      aria-posinset={index + 1}
      aria-setsize={count}
      style={{
        position: 'absolute',
        top: GD_LIST.tray.padY + gdRowOffset(index, 'desktop'),
        start: GD_LIST.tray.padX,
        end: GD_LIST.tray.padX,
      }}
    >
      <GdListRow
        name={c.name}
        statusKind={isDone ? 'ok' : KIND_COPY[c.kind].row}
        statusText={isDone ? 'Done' : KIND_COPY[c.kind].strip}
        {...(isDone || c.days === null ? {} : { figure: `${daysText(c.days)} d` })}
        layout="desktop"
        selected={current}
        onLens={current}
        done={isDone}
        quiet={quiet}
        look={look}
        accessibilityLabel={tokenName(c, isDone)}
        onPress={() => onJump(c.id)}
      />
    </View>
  ),
);
TodayRailRow.displayName = 'TodayRailRow';
