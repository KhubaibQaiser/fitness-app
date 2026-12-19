import type { TextStyle } from 'react-native';
import { useGlassAccessibility, useSafeAreaInsets } from '@gymos/platform';
import { gdFontFace, glassDeckLook, useGdColors } from '@gymos/ui';
import { authType } from '../auth/auth-spec';
import { useAppRouter } from '../shell/use-app-router';
import {
  NOT_FOUND_PAD,
  notFoundActions,
  notFoundArea,
  notFoundSizes,
  notFoundWordmarkPlace,
  type NotFoundAction,
} from './not-found-spec';
import { useNotFoundDeal } from './use-not-found-deal.native';

const face = (
  kind: 'ui' | 'display',
  weight: 400 | 650,
  size: number,
  line: number,
): TextStyle => ({
  fontFamily: gdFontFace(kind, weight).fontFamily,
  fontSize: size,
  lineHeight: line,
});

/**
 * Native: what the 404 draws from (inbox design.md 5.12, 5.13; plan Q14). Native draws it at the app root, in
 * the window with no dock, signed in and out alike: the phone's sizes, the area from the top safe area to the
 * bottom, 76 above the content under the signed-out wordmark and 24 signed in (no wordmark). The ways back
 * still follow the session. Web: `use-not-found-screen.ts`.
 */
export const useNotFoundNative = (signedIn: boolean) => {
  const c = useGdColors();
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const look = glassDeckLook({ ...useGlassAccessibility(), blurUnavailable: false });
  const s = notFoundSizes('phone');
  const area = notFoundArea('phone', false, insets);
  return {
    c,
    look,
    sizes: s,
    area: signedIn ? { ...area, paddingTop: NOT_FOUND_PAD } : area,
    wordmark: [
      authType('phone').wordmark,
      {
        position: 'absolute',
        zIndex: 3,
        color: c.inkSky,
        ...notFoundWordmarkPlace('phone', insets),
      },
    ] satisfies TextStyle[],
    actions: notFoundActions(signedIn),
    go: (action: NotFoundAction) => router.push(action.href),
    text: {
      figure: {
        ...face('display', 650, s.figure.size, s.figure.line),
        letterSpacing: -0.03 * s.figure.size,
        color: c.inkSky,
      },
      title: {
        ...face('display', 650, s.title.size, s.title.line),
        letterSpacing: -0.02 * s.title.size,
        color: c.ink,
        textAlign: 'center',
      },
      line: {
        ...face('ui', 400, s.line.size, s.line.line),
        color: c.inkSky,
        textAlign: 'center',
        marginTop: s.line.above,
      },
    } satisfies Record<string, TextStyle>,
    deal: useNotFoundDeal(s.deck.height),
  };
};

export type NotFoundNativeModel = ReturnType<typeof useNotFoundNative>;
