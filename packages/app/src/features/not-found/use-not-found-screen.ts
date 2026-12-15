'use client';

import { useWindowDimensions, type TextStyle } from 'react-native';
import { isWeb, useGlassAccessibility, useSafeAreaInsets } from '@gymos/platform';
import {
  gdBreakpoint,
  gdFontFace,
  glassDeckLook,
  TABLET_RANGE_MIN_PX,
  useGdColors,
} from '@gymos/ui';
import { useInBrowser } from '../../components/use-in-browser';
import { authType } from '../auth/auth-spec';
import { TOP_BAR_PHONE_PX, TOP_BAR_WIDE_PX } from '../shell/shell-styles';
import { useAppRouter } from '../shell/use-app-router';
import {
  notFoundActions,
  notFoundArea,
  notFoundPanelArea,
  notFoundSizes,
  notFoundWordmarkPlace,
  type NotFoundAction,
  type NotFoundPlacement,
} from './not-found-spec';
import { useNotFoundEntrance } from './use-not-found-entrance';

/** Weight 650 is a string React Native's `fontWeight` type does not list (see `gdText`). */
const face = (kind: 'ui' | 'display', weight: 400 | 650, size: number, line: number) =>
  ({ ...gdFontFace(kind, weight), fontSize: size, lineHeight: line }) as unknown as TextStyle;

const web = (css: object) => (isWeb ? css : {}) as TextStyle;

/**
 * What the 404 draws from (inbox design.md 5.12, 5.13): the width's sizes and area, the colours, the type,
 * the ways back and the entrance. The parts mount after hydration on a hard load and on the first commit of a
 * client navigation (the window is unknown on the server), as Clients' do. The title is `ink`, as the prototype draws it (its `h1` sets no colour).
 */
export const useNotFoundScreen = (signedIn: boolean, placement: NotFoundPlacement = 'window') => {
  const c = useGdColors();
  const { width } = useWindowDimensions();
  const breakpoint = gdBreakpoint(width);
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const look = glassDeckLook({ ...useGlassAccessibility(), blurUnavailable: false });
  const mounted = useInBrowser();
  const entrance = useNotFoundEntrance(signedIn, mounted);
  const s = notFoundSizes(breakpoint);
  return {
    mounted,
    c,
    look,
    sizes: s,
    area:
      placement === 'panel'
        ? notFoundPanelArea(
            width >= TABLET_RANGE_MIN_PX ? TOP_BAR_WIDE_PX : TOP_BAR_PHONE_PX,
            insets,
          )
        : notFoundArea(breakpoint, signedIn, insets),
    wordmark: [
      authType(breakpoint).wordmark,
      {
        position: 'absolute',
        zIndex: 3,
        color: c.inkSky,
        ...notFoundWordmarkPlace(breakpoint, insets),
      },
    ] as TextStyle[],
    actions: notFoundActions(signedIn),
    go: (action: NotFoundAction) => router.push(action.href),
    text: {
      figure: {
        ...face('display', 650, s.figure.size, s.figure.line),
        letterSpacing: -0.03 * s.figure.size,
        color: c.inkSky,
      },
      title: [
        face('display', 650, s.title.size, s.title.line),
        {
          letterSpacing: -0.02 * s.title.size,
          color: c.ink,
          textAlign: 'center',
          maxWidth: '100%',
        },
        web({ overflowWrap: 'anywhere', textWrap: 'balance' }),
      ] as TextStyle[],
      line: [
        face('ui', 400, s.line.size, s.line.line),
        { color: c.inkSky, textAlign: 'center', marginTop: s.line.above },
        web({ maxWidth: `${s.line.maxCh}ch`, textWrap: 'pretty' }),
      ] as TextStyle[],
    },
    bind: entrance.bind,
  };
};

export type NotFoundScreenModel = ReturnType<typeof useNotFoundScreen>;
