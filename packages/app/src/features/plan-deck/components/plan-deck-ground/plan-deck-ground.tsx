'use client';

import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { useGdContentStart } from '../../../../glass-deck/use-gd-sidebar-compact';
import { PLAN_DECK_STYLE_HREF, planDeckWebCss } from '../../plan-deck-web-css';

/**
 * The Plan screen's ground: its styles, the veiled sky and the light of the state, under the pane. The screen draws
 * it around its content, and the route's `loading.tsx` draws it alone with the loading skeleton in the static
 * shell, where the client id is not known yet (ADR-0028 W4). The pane starts where the shell's content starts:
 * 248, or 96 beside the compact sidebar (9.33).
 */
export const PlanDeckGround = ({
  reduced = false,
  light,
  children,
}: {
  reduced?: boolean;
  light: string;
  children: ReactNode;
}) => {
  const style: ViewStyle & { '--pl-start': string } = { '--pl-start': `${useGdContentStart()}px` };
  return (
    <View className={`gd-pl${reduced ? ' rm' : ''}`} style={style}>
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
};
