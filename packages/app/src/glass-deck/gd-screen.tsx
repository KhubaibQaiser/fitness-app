'use client';

import type { ComponentProps } from 'react';
import { View } from 'tamagui';
import { GD_SCREEN_STYLE_HREF, gdScreenWebCss } from './gd-screen-web-css';

type GdScreenProps = Omit<ComponentProps<typeof View>, 'style'> & {
  /** Signed out there is no shell: the screen is the window itself. */
  window?: boolean;
  /** Under 1024, keep the phone dock's clearance under the content (a screen whose scroller has no dock foot). */
  dock?: boolean;
};

/**
 * Web: the root of a Glass Deck screen on the shared layer (ADR-0025, `gd-screen-web-css.ts`). It owns the
 * safe areas, the window's height and who scrolls: under 1024 the document, from 1024 the screen's own
 * scroller. The screen inside holds only its content and its own spacing; its column carries `data-gd-col`
 * (`dataSet={{ gdCol: '' }}` on a React Native view). It takes no `style`, so a screen cannot size or clip it.
 */
export const GdScreen = ({ window = false, dock = false, children, ...rest }: GdScreenProps) => (
  <View {...rest} data-gd-screen={window ? 'window' : ''} {...(dock ? { 'data-gd-dock': '' } : {})}>
    <style href={GD_SCREEN_STYLE_HREF} precedence="default">
      {gdScreenWebCss()}
    </style>
    {children}
  </View>
);
