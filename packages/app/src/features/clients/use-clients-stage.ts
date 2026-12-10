'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import {
  useWindowDimensions,
  type LayoutChangeEvent,
  type ScrollView,
  type View,
} from 'react-native';
import type { RosterRow } from '@gymos/contracts';
import { useSafeAreaInsets } from '@gymos/platform';
import {
  cssBezier,
  GD_BEZIER,
  GD_MS,
  GD_OPEN_MOVE,
  gdAnimate,
  gdMoveBoxToInsets,
  gdMoveFrames,
  gdMovePageBox,
  gdRowHeight,
  gdSpringEasing,
  type GdInsets,
  type GdStage,
} from '@gymos/ui';
import { clientsFamily } from './clients-card-copy';
import { clientsCardHeight, clientsStage } from './clients-layout';
import { CLIENTS_STAGE, clientsOpenFade } from './clients-motion';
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
/** The card's height while the roster loads (section 6, state 1). */
const SKELETON_HEIGHT = 400;

/**
 * The stage's model (design.md 5.5 to 5.9, 7.1 step 5, 7.6 to 7.8): which client the card holds, the swap, dip
 * and deal, the card's height, and the open-client move (shared 9.20) between the card's resting place (the
 * tapped row on the phone) and the page's box.
 */
export const useClientsStage = (m: ClientsScreenModel) => {
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const stage = clientsStage(m.layout, width);
  const { move, reduced } = m;
  const selected = m.selected === null ? null : m.rowAt(m.selected);
  // The card holds the client being opened, else (desktop) the selected one.
  const target = move?.row ?? (m.desktop ? selected : null);
  const [shown, setShown] = useState<RosterRow | null>(null);
  const [faded, setFaded] = useState(false);
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const [eased, setEased] = useState(false);
  const wrap = useRef<ComponentRef<typeof View>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  // React Native Web's View ref is the DOM node; the glass is the wrapper's one child.
  const wrapEl = () => wrap.current as unknown as HTMLElement | null;
  const glassEl = () => wrapEl()?.firstElementChild ?? null;

  const id = target?.id ?? null;
  const shownId = shown?.id ?? null;
  const still = reduced || move !== null || m.away;

  // 7.6 step 2: the content fades toward 0 and is replaced 120 ms in; each new selection cancels the last swap.
  useEffect(() => {
    if (id === shownId || id === null || shownId === null || still) {
      setShown(target);
      setFaded(false);
      return undefined;
    }
    setFaded(true);
    const timer = setTimeout(() => {
      setShown(target);
      setFaded(false);
      scroller.current?.scrollTo({ y: 0, animated: false });
    }, CLIENTS_STAGE.swap.atMs);
    return () => clearTimeout(timer);
    // The shown client changes only through this effect.
  }, [id, target, still]);

  // 7.6 step 2: every change of client restarts the card's dip.
  const dipped = useRef<string | null>(null);
  useEffect(() => {
    const from = dipped.current;
    dipped.current = id;
    if (from === null || id === null || from === id || still) return;
    const { scale, at, ms } = CLIENTS_STAGE.dip;
    glassEl()?.animate([{ scale: 1 }, { scale, offset: at }, { scale: 1 }], {
      duration: ms,
      easing: 'ease-out',
    });
  }, [id]);

  // 7.1 step 5: the first client's card is dealt in. The glass itself moves and fades, so no ancestor of the
  // blur is ever under opacity 1.
  const dealt = useRef(false);
  useLayoutEffect(() => {
    const glass = glassEl();
    if (shown === null || dealt.current || glass === null) return;
    dealt.current = true;
    if (still || !m.desktop) return;
    const { dy, scale, ms } = CLIENTS_STAGE.deal;
    void gdAnimate(
      glass,
      [
        { translate: `0 ${dy}`, scale, opacity: 0 },
        { translate: '0 0', scale: 1, opacity: 1 },
      ],
      { dur: ms, ease: cssBezier(GD_BEZIER.card) },
      { reduced: false },
    );
  }, [shown]);

  const cardHeight =
    stage === null
      ? 0
      : clientsCardHeight(
          shown === null ? SKELETON_HEIGHT : (contentHeight ?? SKELETON_HEIGHT),
          height,
          stage.top,
        );
  // The height eases only once the first client's content has been measured and drawn (7.6 step 3).
  useEffect(() => {
    if (shown !== null && contentHeight !== null) setEased(true);
  }, [shown, contentHeight]);

  const rest: Box | null =
    stage === null
      ? null
      : { top: stage.top, start: stage.cardStart, width: stage.cardWidth, height: cardHeight };
  const stageSize = { width: stage?.width ?? width, height };
  const page = toBox(gdMovePageBox(m.layout.list, stageSize, safe, stage?.top ?? 0), stageSize);

  // Shared 9.20: the card's box and radius fly on the layout spring; position and size move, never scale.
  const flown = useRef<typeof move>(null);
  const flying = useRef<Animation[]>([]);
  // No move any more (the navigation did not land, so the list came back): the card returns to its own styles.
  useLayoutEffect(() => {
    if (move !== null) return;
    flying.current.forEach((a) => a.cancel());
    flying.current = [];
  }, [move]);
  useLayoutEffect(() => {
    const el = wrapEl();
    const glass = glassEl();
    if (move === null || flown.current === move || shownId !== move.row.id) return;
    if (el === null || glass === null) return;
    // Desktop: the resting box is known once the client's content has been measured.
    if (rest !== null && contentHeight === null) return;
    flown.current = move;
    const list = m.layout.list;
    const contentEl = content.current as unknown as HTMLElement | null;
    // Desktop: from the card's height for the content drawn now. A swap less than a frame old may not have
    // reported its new height yet (an open within 120 ms of an arrow key).
    let from =
      rest === null || stage === null || contentEl === null
        ? rest
        : { ...rest, height: clientsCardHeight(contentEl.offsetHeight, height, stage.top) };
    if (from === null) {
      // Phone: the tapped row's box in the stage. Its place comes from the list's own box, because a row that
      // is still entering is drawn at .96 and would measure small. A row no longer in the page is a cut.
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
      const box = {
        x: l.left - h.left,
        y: l.top - h.top + move.index * rowHeight,
        width: l.width,
        height: rowHeight,
      };
      from = toBox(gdMoveBoxToInsets(box, stageSize, rtl), stageSize);
    }
    const open = move.dir === 'open';
    const boxes = open ? [from, page] : [page, from];
    const corner = GD_OPEN_MOVE.radius;
    const radii =
      list === 'desktop'
        ? [corner.page, corner.page]
        : open
          ? [corner.row, corner.page]
          : [corner.page, corner.row];
    const spring = {
      duration: GD_OPEN_MOVE.moveMs,
      easing: gdSpringEasing('layout'),
      fill: 'both',
    } as const;
    const linear = { ...spring, easing: 'linear' };
    const fades = gdMoveFrames(move.dir, list);
    const running = [
      el.animate(boxes.map(frame), spring),
      glass.animate(
        radii.map((r) => ({ borderRadius: `${r}px` })),
        spring,
      ),
      ...(fades.content === null || contentEl === null
        ? []
        : [contentEl.animate(fades.content, linear)]),
      ...(fades.card === null ? [] : [glass.animate(fades.card, linear)]),
    ];
    flying.current = running;
    const done = () => {
      // Back: the card is at rest again and its own styles place it. Open: it holds the page's box until the route swaps.
      if (!open) running.forEach((a) => a.cancel());
      m.onMoved();
    };
    running[0]?.finished.then(done, (error: unknown) => {
      // Cancelled when the screen leaves mid-move: nothing more to do.
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
    });
  }, [move, shownId, contentHeight]);

  const openFade = clientsOpenFade({
    desktop: m.desktop,
    client: shown !== null,
    away: m.away,
    move: move?.dir ?? null,
    reduced,
  });
  return {
    stage,
    shown,
    faded,
    refs: { wrap, content, scroller },
    /** The card is in the page: always on desktop while there is someone (or the roster loads), on the phone only in the move. */
    carded: m.desktop
      ? m.roster.loading || m.roster.count > 0
      : move !== null && shownId === move.row.id,
    loading: m.roster.loading,
    /** Desktop, back by the browser: the card is in the page's box until the move takes it back to rest. */
    cardBox: m.returning || move?.dir === 'back' ? page : rest,
    cardHeight,
    /** The light runs from the stage's top to the card's bottom, and down the whole stage behind an open page (3.6). */
    lightHeight: stage === null ? 0 : m.paged ? height : stage.top + cardHeight,
    lightGrows: !reduced && (m.paged || m.returning),
    heightEase:
      eased && !reduced && move === null
        ? `height ${CLIENTS_STAGE.heightMs}ms ${gdSpringEasing('control')},top ${CLIENTS_STAGE.heightMs}ms ${gdSpringEasing('control')}`
        : 'none',
    contentFade: `opacity ${reduced ? GD_MS.reduced : CLIENTS_STAGE.swap.fadeMs}ms ${reduced ? 'linear' : 'ease'}`,
    family: m.desktop && target !== null ? clientsFamily(target) : null,
    openShown: openFade.shown,
    openDelay: openFade.delayMs,
    /** Reduced motion: the open is a 120 ms fade of the list and the stage before the route (7.11). */
    fadedOut: reduced && m.away && move === null && !m.returning,
    /** The chart is drawn already when the card comes back from the client's page (7.8). */
    instant: shown !== null && shown.id === m.backId,
    onContentLayout: (e: LayoutChangeEvent) => setContentHeight(e.nativeEvent.layout.height),
    onOpen: () => {
      if (m.selected !== null) m.onRow(m.selected);
    },
  };
};
