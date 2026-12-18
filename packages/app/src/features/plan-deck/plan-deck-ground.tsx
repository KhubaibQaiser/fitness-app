'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { PLAN_DECK_STYLE_HREF, planDeckWebCss } from './plan-deck-web-css';

/**
 * The Plan screen's ground: its styles, the veiled sky and the light of the state, under the pane. The screen draws
 * it around its content, and the route's `loading.tsx` draws it alone with the loading skeleton in the static
 * shell, where the client id is not known yet (ADR-0028 W4).
 */
export const PlanDeckGround = ({
  reduced = false,
  light,
  children,
}: {
  reduced?: boolean;
  light: string;
  children: ReactNode;
}) => (
  <View className={`gd-pl${reduced ? ' rm' : ''}`}>
    <style href={GD_GLASS_STYLE_HREF} precedence="default">
      {glassDeckWebCss()}
    </style>
    <style href={PLAN_DECK_STYLE_HREF} precedence="default">
      {planDeckWebCss()}
    </style>
    <GlassDeckSky veil />
    <View className="need" data-kind={light} aria-hidden>
      <i className="k-flag" />
      <i className="k-over" />
      <i className="k-draft" />
      <i className="k-clear" />
    </View>
    {children}
  </View>
);
