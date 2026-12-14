'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { useGlassAccessibility } from '@gymos/platform';
import { glassDeckLook, useGdColors } from '@gymos/ui';
import { useHandoff } from '../handoff/use-handoff';
import { useAppRouter } from '../shell/use-app-router';
import { MORE_KEY } from './today-token-moves';
import type { ViewHandle } from './today-view-handle';
import { useHeroVeil } from './use-hero-veil';
import { useRingFlight } from './use-ring-flight';
import { useTodayDeck } from './use-today-deck';
import { useTodayKeys } from './use-today-keys';
import { useTokenMotion } from './use-token-motion';

// Before the count is known the row shows 6 waiting tokens (phone) or 8 waiting rows (desktop); a later
// load keeps the last count it knew (O225).
let knownCount: number | null = null;
// Set by the first Today mount in this tab. Read through `useSyncExternalStore`, whose server snapshot is false, so a
// hydration (which must agree with the server's blank first frame) never sees it.
let clientMounted = false;
const noSubscription = () => () => undefined;
export const WAITING = { phone: 6, desktop: 8 } as const;

const asDom = (r: RefObject<ViewHandle | null>) => r as unknown as RefObject<HTMLElement | null>;

/** The Today screen's whole model: the deck, the glass look, the DOM handles the motion needs, the keys. */
export const useTodayScreen = () => {
  const m = useTodayDeck();
  const router = useAppRouter();
  const flying = useHandoff().phase !== 'idle';
  // The entrance whose top card was last nudged (5.6): held here, above the stack, which mounts again at 1024.
  const nudged = useRef(0);
  // The colours, as `var(--gd-…)` strings on the web: the same HTML in either theme.
  const c = useGdColors();
  const look = glassDeckLook({ ...useGlassAccessibility(), blurUnavailable: false });
  // The server does not know the window: the screen draws after the first client frame.
  // After the first one in this tab it starts true: a later mount is a client navigation, which never drew on
  // the server, and a first frame without the screen would flash between the route's skeleton and the page.
  const [mountedAfterEffect, setMounted] = useState(false);
  const mounted =
    useSyncExternalStore(
      noSubscription,
      () => clientMounted,
      () => false,
    ) || mountedAfterEffect;
  useEffect(() => {
    clientMounted = true;
    setMounted(true);
  }, []);

  const light = useRef<ViewHandle>(null);
  const skipButton = useRef<ViewHandle>(null);
  const goButton = useRef<ViewHandle>(null);
  const { el: ringEl, text: ringText } = useRingFlight(m.ring, m.reduced, m.onRingLanded);

  useTodayKeys({
    // Not while the panel from sign-in is still becoming the top card (auth design.md 7.9).
    enabled: m.mode === 'deck' && !m.busy && !flying,
    act: m.act,
    skip: () => m.skip(),
    back: m.back,
  });

  const visible = m.visibleClients;
  const heroVeil = useHeroVeil(m.mode === 'cleared' && m.ring.at === 'hero');
  const order = useMemo(
    () => (visible === null ? [] : [...visible.map((c) => c.id), MORE_KEY]),
    [visible],
  );
  // One motion for whichever row is drawn: the phone tokens ("+N" last) or the desktop list rows.
  const registerToken = useTokenMotion(m.entrance, m.deck?.filter ?? 'all', order, m.reduced);
  // Written in an effect, never during render: render also runs on the server, where this module is shared
  // by every request.
  useEffect(() => {
    if (visible !== null) knownCount = visible.length;
  }, [visible]);
  const waiting = knownCount ?? (m.layout.phone ? WAITING.phone : WAITING.desktop);

  return {
    ...m,
    look,
    c,
    mounted,
    nudged,
    visible: visible ?? [],
    waiting,
    heroVeil,
    registerToken,
    // Drawn only after mount (the gate above), so the server and the client never disagree on the day.
    date: new Date().toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
    refs: { light, skipButton, goButton, ringEl, ringText },
    dom: {
      light: asDom(light),
      skipButton: asDom(skipButton),
      goButton: asDom(goButton),
      ringEl: asDom(ringEl),
    },
    navigate: (href: string) => router.push(href),
  };
};

export type TodayScreenModel = ReturnType<typeof useTodayScreen>;
