'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useWindowDimensions } from 'react-native';
import { downloadBlob } from '@gymos/platform';
import { GD_COMPACT_MIN_PX, GD_MS, gdSpringCurve, toast, useReducedMotion } from '@gymos/ui';
import {
  useClientDetail,
  useClientProgress,
  useDownloadCredentialsPdf,
  useMe,
  usePublicConfig,
  useVitals,
} from '../../api';
import { useInBrowser } from '../../components/use-in-browser';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { useReadsFailed } from '../../lib/use-reads-failed';
import { useBirthDate } from '../client-birth-date/use-birth-date';
import { clientsLanded, clientsMark, clientsMarked } from '../clients/clients-kept';
import { CLIENTS_STAGE } from '../clients/clients-motion';
import {
  clientsClosingNow,
  clientsClosingSet,
  clientsOpeningTake,
  clientsRowBox,
  clientsSwitchLand,
  clientsSwitchNow,
  clientsSwitchSubscribe,
} from '../clients/clients-switch';
import { clientsInColumn } from '../clients/use-clients-keys';
import { usePlanDeckShown } from '../plan-deck/use-plan-deck-shown';
import { useAppRouter } from '../shell/use-app-router';
import { useRoutePrefetch } from '../shell/use-route-prefetch';
import { clientPageFacts } from './client-page-facts';
import { pressMenuItem } from './client-page-menu-press';
import { clientPageMove } from './client-page-move';
import { intakePdfFailedSave } from './client-page-pdf-failed-save';
import { planBlock, planDietGroups, planGoalRows } from './client-page-plan';
import {
  CLIENT_PAGE_SECTIONS,
  clientPageSectionPath,
  sectionRegions,
  type ClientPageSection,
} from './client-page-section';
import {
  clientPageMenu,
  clientPagePanelHrefs,
  clientPageView,
  escapeGoesBack,
  pdfFailure,
  type MenuItem,
} from './client-page-view';
import { useClientPageMenuHandover } from './use-client-page-menu-handover';
import { useClientPageNoteSheet } from './use-client-page-note-sheet';
import { useClientPageNotes } from './use-client-page-notes';
import { useClientPageSectionMotion } from './use-client-page-section-motion';
import { useClientPageUncovered } from './use-client-page-uncovered';

const ORDER = CLIENT_PAGE_SECTIONS.map((s) => s.id);

/** The pinned bar takes over this far above the name's bottom edge (design 4, shared 9.22). */
const PIN_ABOVE = 48;
/** A section change while pinned leaves the new section right under the bar (4). */
const KEEP_ABOVE = 44;
const MENU_FOCUS_MS = 60;
const PDF_PREPARING = 'Preparing the intake PDF.';
const PDF_READY = 'The intake PDF is ready.';
/** Another overlay (the command palette, a sheet, a dialog) is open: its own Escape wins. */
const overlayOpen = (): boolean =>
  document.querySelector('[role=dialog][aria-modal]:not([aria-hidden=true])') !== null;
/** The arrival's last block (a well at 200 + 60 n) has risen by then. */
const ENTRANCE_MS = 1200;

/** The glass dips as another client's page replaces this one (7.4): to .985 at 30% of 416 ms and back. */
const dip = (glass: Element | null | undefined, from: number) => {
  if (glass == null) return;
  const { scale, at, ms } = CLIENTS_STAGE.dip;
  const run = glass.animate([{ scale: 1 }, { scale, offset: at }, { scale: 1 }], {
    duration: ms,
    easing: 'ease-out',
  });
  run.currentTime = from;
};

const typing = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement &&
  (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

/** The move was cut short because the page left first: nothing more to do. */
const leftFirst = (error: unknown) => {
  if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
};

/**
 * The client page's model (design 3 to 9): its data, the derived words, the section, the pinned bar, the
 * phone's open and back moves, the menu, the keys and what the live region says. `gone`: the browser's Back
 * took the address and the deck holds the page for its move back to the row (phone), then calls `onGone`.
 */
export const useClientPage = (
  clientId: string,
  initial: ClientPageSection,
  gone = false,
  onGone: () => void = () => undefined,
  covered = false,
) => {
  const router = useAppRouter();
  const reduced = useReducedMotion();
  const desktop = useWindowDimensions().width >= GD_COMPACT_MIN_PX;
  const detail = useClientDetail(clientId);
  const progress = useClientProgress(clientId);
  // The details well's measurements (owner, 2026-12-11).
  const vitals = useVitals(clientId);
  const me = useMe();
  const config = usePublicConfig();
  // Overview's notes well (5.7); the page does not wait for it.
  const notes = useClientPageNotes(clientId);
  const pdf = useDownloadCredentialsPdf(clientId, intakePdfFailedSave(clientId));

  // False on the server and during hydration, so markup that reads `desktop` matches before it switches.
  const hydrated = useInBrowser();
  const [section, setSection] = useState<ClientPageSection>(initial);
  const [stuck, setStuck] = useState(false);
  // From 1024 on Progress, the figure block is at its line under the sections row (4).
  const [figStuck, setFigStuck] = useState(false);
  const [say, setSay] = useState('');
  const [menu, setMenu] = useState<{ top: number; end: number } | null>(null);
  const note = useClientPageNoteSheet(clientId, setSay);
  // Desktop, this page replaced another in place (7.4): it keeps focus in the list.
  const [switched] = useState(() => clientsSwitchNow()?.to === clientId);
  const leaving = useSyncExternalStore(
    clientsSwitchSubscribe,
    () => clientsSwitchNow()?.from === clientId,
    () => false,
  );
  const root = useRef<HTMLElement | null>(null);
  const scroller = useRef<HTMLElement | null>(null);
  const name = useRef<HTMLElement | null>(null);
  const content = useRef<HTMLElement | null>(null);
  const back = useRef<HTMLButtonElement | null>(null);
  const more = useRef<HTMLButtonElement | null>(null);
  const menuEl = useRef<HTMLElement | null>(null);
  const bindMenu = useCallback((node: unknown) => {
    menuEl.current = node instanceof HTMLElement ? node : null;
  }, []);
  const menuShown = useRef(false);
  const isShown = usePlanDeckShown();
  const handover = useClientPageMenuHandover(menuEl, () =>
    desktop ? note.show() : note.showFromMenu(),
  );

  // The vitals list waits with the rest, so the details well arrives whole (no row popping in later).
  // A progress refetch that fails keeps its data: Progress shows its own error then, not the page (6, row 21).
  const failed = useReadsFailed(detail, progress, vitals);
  const ready =
    !failed &&
    detail.data !== undefined &&
    progress.data !== undefined &&
    vitals.data !== undefined;
  const units = unitPrefsFrom(me.data, config.data);
  const view = ready ? clientPageView(detail.data, progress.data, units) : null;
  // The page's goal, plan and dietary controls and its menu go to panel routes: ready when the page draws (O400).
  useRoutePrefetch(ready ? clientPagePanelHrefs(clientId) : null);
  const facts =
    ready && view !== null
      ? clientPageFacts(detail.data, progress.data, vitals.data.items, units, view.steps.length > 0)
      : [];
  // Plan (design 5.9), from the same detail and progress series.
  // The control moves at once; the content follows after the old section's blocks leave (7.5).
  const motion = useClientPageSectionMotion(root, initial, reduced, () => {
    const s = scroller.current;
    if (s !== null && s.scrollTop > nameBottom() - KEEP_ABOVE)
      s.scrollTop = nameBottom() - KEEP_ABOVE;
  });
  const shown = motion.shown;
  const regions = sectionRegions(shown);
  const sections =
    ready && view !== null
      ? {
          series: progress.data,
          steps: regions.step || motion.folding.step,
          figure: regions.fig || motion.folding.fig,
          plan: planBlock(detail.data, progress.data),
          planGoal: planGoalRows(detail.data, progress.data.today, units),
          planDiet: planDietGroups(detail.data),
          goalHref: `/clients/${clientId}/goal/new`,
          dietHref: `/clients/${clientId}/dietary`,
        }
      : null;
  const items: MenuItem[] =
    detail.data === undefined
      ? []
      : clientPageMenu(detail.data, {
          pending: pdf.isPending,
          failed: pdf.isError ? pdfFailure(pdf.error) : null,
        });

  // The arrival (7.1 step 6): focus on Back without scrolling, and the client and state said once.
  const arrived = useRef(false);
  useEffect(() => {
    if (view === null || arrived.current || detail.data === undefined) return;
    arrived.current = true;
    if (!switched && !covered) back.current?.focus({ preventScroll: true });
    setSay(`${detail.data.client.name}. ${view.state.label}.`);
  });

  // Opened from the list: this entry is marked, so Back can use the history (a link to this client later cannot).
  useEffect(() => {
    if (clientsLanded(clientId, window.history.state))
      window.history.replaceState(clientsMark(window.history.state, clientId), '');
  }, [clientId]);

  const pane = () => root.current?.querySelector<HTMLElement>('.card2') ?? null;
  // Arrived in place: the switch is over and the glass finishes its dip (7.4).
  // Phone, opened by a tap on its row: the page itself grows out of the row (owner, 2026-12-11).
  useLayoutEffect(() => {
    if (switched) {
      clientsSwitchLand(clientId);
      if (!reduced) dip(pane(), CLIENTS_STAGE.swap.atMs);
      return;
    }
    const row = clientsOpeningTake(clientId) ? clientsRowBox(clientId) : null;
    const el = pane();
    // Reduced motion: no move, the pane's own 120 ms fade (7.11).
    if (desktop || reduced || row === null || el === null) return;
    clientPageMove(el, scroller.current, row, 'open').catch(leftFirst);
  }, []);
  const wasCovered = useRef(covered);
  useLayoutEffect(() => {
    if (wasCovered.current && !covered && !desktop && !reduced)
      pane()?.animate([{ opacity: 0, transform: 'translateY(12px)' }, {}], {
        duration: gdSpringCurve('layout').durationMs,
        easing: `linear(${gdSpringCurve('layout').points.join(',')})`,
      });
    wasCovered.current = covered;
  }, [covered]);
  useClientPageUncovered(covered, back);
  // Leaving for another client: the content fades and the glass starts its dip (7.4).
  useEffect(() => {
    if (leaving && !reduced) dip(root.current?.querySelector('.card2'), 0);
  }, [leaving]);

  // The arrival's rises and deal play once (7.1); a later return to Overview does not replay them.
  const [entrance, setEntrance] = useState(true);
  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => setEntrance(false), ENTRANCE_MS);
    return () => clearTimeout(t);
  }, [ready]);

  // The pinned bar (4): stuck once the scroller passes the name's bottom less 48.
  useEffect(() => {
    const s = scroller.current;
    if (s === null) return undefined;
    const onScroll = () => {
      setStuck(s.scrollTop > nameBottom() - PIN_ABOVE);
      const fig = desktop ? s.querySelector<HTMLElement>('.qfig') : null;
      const line = parseFloat(s.style.getPropertyValue('--qtop')) || 0;
      setFigStuck(
        fig !== null && fig.getBoundingClientRect().top <= s.getBoundingClientRect().top + line + 1,
      );
    };
    s.addEventListener('scroll', onScroll, { passive: true });
    return () => s.removeEventListener('scroll', onScroll);
  }, [ready, desktop]);

  // Scroll padding (4; WCAG 2.4.11): the strip, the sections row and, on Progress from 1024, the pinned figure
  // block, plus 12; and the figure's line. Worked out again whenever the page lays out.
  useLayoutEffect(() => {
    const s = scroller.current;
    if (s === null) return;
    const h = (sel: string) => s.querySelector<HTMLElement>(sel)?.offsetHeight ?? 0;
    const bar = h('.strip') + h('.secw');
    s.style.setProperty('--qtop', `${bar - 1}px`);
    s.style.scrollPaddingTop = `${bar + (desktop ? h('.qfig') : 0) + 12}px`;
  });

  // With the menu open the page behind is inert (9.3).
  useEffect(() => {
    if (scroller.current !== null) scroller.current.inert = menu !== null;
    menuShown.current = menu !== null;
  }, [menu]);

  const nameBottom = () => {
    const n = name.current;
    return n === null ? 0 : n.offsetTop + n.offsetHeight;
  };
  const close = () => {
    // From the list: the browser's Back lands on the marked entry and Clients plays the back move (7.3).
    if (clientsMarked(window.history.state) === clientId) router.back();
    else router.push(`/clients${window.location.search}`);
  };
  // Desktop (owner, 2026-12-10): the pane fades out as the list's "No client selected" fades back in, then the
  // page closes. The browser's own Back cannot wait, so it is a cut with the note fading in.
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (closeTimer.current !== null) clearTimeout(closeTimer.current);
      if (clientsClosingNow() === clientId) clientsClosingSet(null);
    },
    [],
  );
  /**
   * Phone (owner, 2026-12-11): the page shrinks back into its row (shared 9.20 in reverse), then `then` runs.
   * Reduced motion: a 120 ms fade. A row the list no longer draws is a cut.
   */
  const shrink = (then: () => void) => {
    const el = pane();
    const row = clientsRowBox(clientId);
    if (el === null || row === null) {
      then();
      return;
    }
    const run = reduced
      ? el.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: GD_MS.reduced,
          easing: 'linear',
          fill: 'forwards',
        }).finished
      : clientPageMove(el, scroller.current, row, 'back');
    run.then(then, leftFirst);
  };
  const goBack = () => {
    if (closing || gone) return;
    setClosing(true);
    // The list fades back in with the closing page: the note on desktop, the column on the phone.
    clientsClosingSet(clientId);
    if (desktop) closeTimer.current = setTimeout(close, reduced ? GD_MS.reduced : GD_MS.move);
    else shrink(close);
  };
  // The browser's Back took the address (phone): the held page shrinks into its row, then goes.
  useEffect(() => {
    if (gone) shrink(onGone);
  }, [gone]);
  const choose = (id: ClientPageSection) => {
    if (id === section) return;
    setSection(id);
    // The address follows without a new entry or a remount (8.3: the section replaces the route).
    window.history.replaceState(
      window.history.state,
      '',
      `${clientPageSectionPath(clientId, id)}${window.location.search}`,
    );
    motion.go(section, id);
    setSay(`${CLIENT_PAGE_SECTIONS.find((x) => x.id === id)?.label ?? ''}.`);
  };
  const openMenu = () => {
    const r = more.current?.getBoundingClientRect();
    if (r === undefined) return;
    // Desktop: 2 under the button, the right edge on the seat's (8 in from the button's).
    setMenu({ top: r.bottom + 2, end: window.innerWidth - r.right + 8 });
  };
  // The page behind is inert while the menu is open, so it is released before focus goes back to More.
  const focusMore = () => {
    if (scroller.current !== null) scroller.current.inert = false;
    more.current?.focus({ preventScroll: true });
  };
  const closeMenu = () => {
    setMenu(null);
    focusMore();
  };
  const frontButton = () =>
    root.current?.querySelector<HTMLElement>('.step.front [role=button]') ?? null;
  const birthDate = useBirthDate({
    clientId,
    onFile: detail.data?.client.dob ?? null,
    goalHref: detail.data?.goal == null ? null : `/clients/${clientId}/goal/new`,
    onGo: (href) => router.push(href),
    onAdded: () => {
      setTimeout(() => (frontButton() ?? more.current)?.focus({ preventScroll: true }), 0);
    },
  });
  const downloadPdf = async (close: () => void) => {
    const client = detail.data?.client;
    if (client === undefined) return;
    const safe = client.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    const name = safe === '' ? 'client-credentials.pdf' : `client-${safe}-credentials.pdf`;
    setSay(PDF_PREPARING);
    try {
      await pdf.mutateAsync((file) => downloadBlob(file, name));
      if (menuShown.current) close();
      setSay(PDF_READY);
    } catch (cause) {
      console.error('[client.intake-pdf] download failed', { clientId, cause });
      if (isShown.current && !menuShown.current) toast.error(pdfFailure(cause));
      else setSay(pdfFailure(cause));
    }
  };
  const runStep = () => {
    const front = view?.steps[0];
    if (shown === 'overview' && front?.id === 'dob') frontButton()?.click();
    if (shown === 'overview' && front?.href != null) router.push(front.href);
  };

  useEffect(() => {
    if (menu === null) return undefined;
    const t = setTimeout(
      () => menuEl.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus(),
      MENU_FOCUS_MS,
    );
    return () => clearTimeout(t);
  }, [menu !== null]);

  // Keys (8.2): Escape closes the menu, else goes back; 1 to 3 and the arrows change section; Enter runs the step.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Focus in the roster beside the page (desktop): the list's keys win, the page's are ignored (8.2).
      if (e.defaultPrevented || gone || covered || birthDate.asking || clientsInColumn(e.target))
        return;
      if (e.target instanceof Element && e.target.closest('dialog') !== null) return;
      if (handover.handing) {
        if (e.key === 'Escape') e.preventDefault();
        return;
      }
      if (e.key === 'Escape') {
        if (menu !== null) {
          e.preventDefault();
          closeMenu();
        } else if (
          escapeGoesBack({
            defaultPrevented: false,
            field: typing(e.target),
            overlay: overlayOpen(),
          })
        ) {
          e.preventDefault();
          goBack();
        }
        return;
      }
      // The sheet owns every key but Escape while it is open (8.2).
      if (note.open) return;
      if (menu !== null) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const rows = [...(menuEl.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
        const at = rows.indexOf(document.activeElement as HTMLElement);
        rows[(at + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length]?.focus();
        e.preventDefault();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || view === null) return;
      const byNumber = /^[1-9]$/.test(e.key) ? ORDER[Number(e.key) - 1] : undefined;
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      const byArrow = step === 0 ? undefined : ORDER[ORDER.indexOf(section) + step];
      if (byNumber !== undefined) choose(byNumber);
      else if (byArrow !== undefined) choose(byArrow);
      else if (e.key === 'Enter') {
        const t = e.target as HTMLElement | null;
        if (t?.closest('[role=button],[role=link],a,button') != null) return;
        e.preventDefault();
        runStep();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  return {
    clientId,
    birthDate,
    reduced,
    desktop,
    hydrated,
    entrance,
    loading: !ready && !failed,
    leaving,
    switched,
    closing,
    failed,
    progress,
    units,
    retry: () => {
      void detail.refetch();
      void progress.refetch();
      void vitals.refetch();
    },
    data: detail.data,
    view,
    facts,
    sections,
    section,
    shown,
    stuck,
    figStuck,
    say,
    items,
    menu,
    menuHanding: handover.handing,
    notes,
    note,
    refs: { root, scroller, name, content, back, more, menuEl: bindMenu },
    onSection: (id: string) => choose(id as ClientPageSection),
    onBack: goBack,
    onMore: () => {
      if (!handover.handing) (menu === null ? openMenu : closeMenu)();
    },
    onCloseMenu: closeMenu,
    go: (href: string) => router.push(href),
    onSay: setSay,
    /** "Log weigh-in": a link, so Next prefetches the route while it shows (O400). */
    logWeighInHref: `/clients/${clientId}/vitals/new`,
    onItem: (item: MenuItem) => {
      pressMenuItem(item, {
        handing: handover.handing,
        closeMenu,
        addNote: handover.start,
        downloadPdf: (close) => void downloadPdf(close),
        openOutside: (href) => window.open(href, '_blank', 'noopener'),
        go: (href) => router.push(href),
      });
    },
  };
};

export type ClientPageModel = ReturnType<typeof useClientPage>;
