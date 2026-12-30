'use client';

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { gdSpringEasing, useReducedMotion } from '@gymos/ui';
import { useInBrowser } from '../../components/use-in-browser';
import { useAppRouter } from '../shell/use-app-router';
import { GUIDE_LAYOUT_MS } from './guide-motion';
import { guideCurrent, guideJumpTop, guideLayoutTop } from './guide-scroll';
import { useElementRef } from './use-element-ref';

const DESKTOP_FROM = 1024;
const STUCK_AFTER_PX = 4;
const LINE_DESKTOP_PX = 40;
const LINE_PHONE_PX = 24;
const HOLD_CURRENT_MS = 900;
const RISE_PX = 12;
const STAGGER_MS = 40;

export const guideHeadingId = (sectionId: string) => `h-${sectionId}`;

export const useGuidePage = (ids: readonly string[]) => {
  const router = useAppRouter();
  const reduced = useReducedMotion();
  const desktop = useWindowDimensions().width >= DESKTOP_FROM;
  const mounted = useInBrowser();
  const [scroller, scrollRef] = useElementRef();
  const [pane, paneRef] = useElementRef();
  const [article, articleRef] = useElementRef();
  const more = useRef<HTMLButtonElement>(null);
  const heldUntil = useRef(0);
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [current, setCurrent] = useState(ids[0]);

  const jump = (id: string, how: { cut?: boolean; keepAddress?: boolean } = {}) => {
    const section = document.getElementById(id);
    const el = scroller.current;
    if (section === null || el === null || !ids.includes(id)) return;
    const top = guideJumpTop({
      sectionTop: guideLayoutTop(section),
      scrollerTop: guideLayoutTop(el),
      paneHeight: desktop ? null : (pane.current?.offsetHeight ?? 0),
    });
    setOpen(false);
    heldUntil.current = performance.now() + HOLD_CURRENT_MS;
    setCurrent(id);
    el.scroll({ top, behavior: reduced || how.cut === true ? 'auto' : 'smooth' });
    document.getElementById(guideHeadingId(id))?.focus({ preventScroll: true });
    if (how.keepAddress !== true) window.history.replaceState(null, '', `#${id}`);
  };

  const spy = useEffectEvent(() => {
    const el = scroller.current;
    if (el === null) return;
    setStuck(el.scrollTop > STUCK_AFTER_PX);
    if (performance.now() < heldUntil.current) return;
    const below = desktop ? LINE_DESKTOP_PX : (pane.current?.offsetHeight ?? 0) + LINE_PHONE_PX;
    const tops = ids.flatMap((id) => {
      const section = document.getElementById(id);
      return section === null ? [] : [{ id, top: section.getBoundingClientRect().top }];
    });
    const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    setCurrent(guideCurrent(tops, el.getBoundingClientRect().top + below, atEnd));
  });

  const landOnAddress = () => jump(window.location.hash.slice(1), { cut: true, keepAddress: true });

  const arrive = useEffectEvent(() => {
    scroller.current?.scroll({ top: 0 });
    landOnAddress();
    if (!reduced)
      [pane.current, article.current].forEach((el, i) =>
        el?.animate(
          [
            { opacity: 0, transform: `translateY(${RISE_PX}px)` },
            { opacity: 1, transform: 'none' },
          ],
          {
            duration: GUIDE_LAYOUT_MS,
            delay: i * STAGGER_MS,
            easing: gdSpringEasing('layout'),
            fill: 'backwards',
          },
        ),
      );
  });

  const onFonts = useEffectEvent(() => {
    if (performance.now() < heldUntil.current) landOnAddress();
  });

  useLayoutEffect(
    function syncGuidePositionAndFonts() {
      if (!mounted) return undefined;
      let here = true;
      arrive();
      void document.fonts.ready.then(() => {
        if (here) onFonts();
      });
      return () => {
        here = false;
      };
    },
    [mounted],
  );

  useEffect(
    function listenForGuideScroll() {
      const el = scroller.current;
      if (!mounted || el === null) return undefined;
      const onScroll = () => spy();
      el.addEventListener('scroll', onScroll, { passive: true });
      return () => el.removeEventListener('scroll', onScroll);
    },
    [mounted, scroller],
  );

  const onHash = useEffectEvent(() => jump(window.location.hash.slice(1), { keepAddress: true }));
  useEffect(function listenForAddressChanges() {
    const listen = () => onHash();
    window.addEventListener('hashchange', listen);
    return () => window.removeEventListener('hashchange', listen);
  }, []);

  const foldable = open && !desktop;
  useEffect(
    function listenForEscape() {
      if (!foldable) return undefined;
      const onKey = (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        setOpen(false);
        more.current?.focus();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    },
    [foldable],
  );

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return {
    refs: { scroll: scrollRef, pane: paneRef, article: articleRef, more },
    mounted,
    desktop,
    reduced,
    open,
    toggle: () => setOpen((o) => !o),
    stuck: stuck && !desktop,
    current,
    jump: (id: string) => jump(id),
    go,
    back: () => go('/tools'),
  };
};

export type GuidePage = ReturnType<typeof useGuidePage>;
