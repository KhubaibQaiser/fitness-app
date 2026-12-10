'use client';

import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import { useWindowDimensions, type View } from 'react-native';
import { useSafeAreaInsets } from '@gymos/platform';
import {
  GD_OPEN_MOVE,
  gdMoveBoxToInsets,
  gdMoveFrames,
  gdMovePageBox,
  gdRowHeight,
  gdSpringEasing,
  type GdInsets,
  type GdStage,
} from '@gymos/ui';
import { CLIENTS_LIST_ID, clientsRowDomId } from './use-clients-keys';
import type { ClientsScreenModel } from './use-clients-screen';

type Box = { top: number; start: number; width: number; height: number };

const toBox = (i: GdInsets, s: GdStage): Box => ({
  top: i.top,
  start: i.start,
  width: s.width - i.start - i.end,
  height: s.height - i.top - i.bottom,
});
const frame = (b: Box) => ({
  top: `${b.top}px`,
  insetInlineStart: `${b.start}px`,
  width: `${b.width}px`,
  height: `${b.height}px`,
});

/**
 * The phone stage's model (design.md 7.7, 7.8): the open-client move (shared 9.20) of the card between the
 * tapped row and the page's box.
 */
export const useClientsStage = (m: ClientsScreenModel) => {
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const { move } = m;
  const shown = move?.row ?? null;
  const wrap = useRef<ComponentRef<typeof View>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  // React Native Web's View ref is the DOM node; the glass is the wrapper's one child.
  const wrapEl = () => wrap.current as unknown as HTMLElement | null;
  const glassEl = () => wrapEl()?.firstElementChild ?? null;

  const stageSize = { width, height };
  const page = toBox(gdMovePageBox(m.layout.list, stageSize, safe, 0), stageSize);

  // Shared 9.20: the card's box and radius fly on the layout spring; position and size move, never scale.
  const flown = useRef<typeof move>(null);
  useLayoutEffect(() => {
    const el = wrapEl();
    const glass = glassEl();
    if (move === null || flown.current === move || el === null || glass === null) return;
    flown.current = move;
    const list = m.layout.list;
    const contentEl = content.current as unknown as HTMLElement | null;
    // The tapped row's box in the stage. Its place comes from the list's own box, because a row that is still
    // entering is drawn at .96 and would measure small. A row no longer in the page is a cut.
    const listEl = document.getElementById(CLIENTS_LIST_ID);
    const host = el.parentElement;
    if (
      document.getElementById(clientsRowDomId(move.index)) === null ||
      listEl === null ||
      host === null
    ) {
      m.onMoved();
      return;
    }
    const l = listEl.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    const rtl = getComputedStyle(host).direction === 'rtl';
    const rowHeight = gdRowHeight(list);
    const row = {
      x: l.left - h.left,
      y: l.top - h.top + move.index * rowHeight,
      width: l.width,
      height: rowHeight,
    };
    const from = toBox(gdMoveBoxToInsets(row, stageSize, rtl), stageSize);
    const open = move.dir === 'open';
    const corner = GD_OPEN_MOVE.radius;
    const spring = {
      duration: GD_OPEN_MOVE.moveMs,
      easing: gdSpringEasing('layout'),
      fill: 'both',
    } as const;
    const linear = { ...spring, easing: 'linear' };
    const fades = gdMoveFrames(move.dir, list);
    const running = [
      el.animate((open ? [from, page] : [page, from]).map(frame), spring),
      glass.animate(
        (open ? [corner.row, corner.page] : [corner.page, corner.row]).map((r) => ({
          borderRadius: `${r}px`,
        })),
        spring,
      ),
      ...(fades.content === null || contentEl === null
        ? []
        : [contentEl.animate(fades.content, linear)]),
      ...(fades.card === null ? [] : [glass.animate(fades.card, linear)]),
    ];
    const done = () => {
      // Back: the card leaves with the move. Open: it holds the page's box until the route swaps.
      if (!open) running.forEach((a) => a.cancel());
      m.onMoved();
    };
    running[0]?.finished.then(done, (error: unknown) => {
      // Cancelled when the screen leaves mid-move: nothing more to do.
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
    });
  }, [move]);

  return {
    shown,
    refs: { wrap, content },
    /** The card is in the page only during the move. */
    carded: move !== null,
    /** Back by the browser: the card is in the page's box until the move takes it back to the row. */
    cardBox: m.returning || move?.dir === 'back' ? page : null,
    /** The chart is drawn already when the card comes back from the client's page (7.8). */
    instant: shown !== null && shown.id === m.backId,
  };
};
