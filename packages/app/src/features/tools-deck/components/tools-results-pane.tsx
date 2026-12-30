'use client';

import { useId, type RefObject } from 'react';
import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import type { ToolsModel } from '../use-tools-screen';
import { ToolsHeroBmi } from './tools-hero-bmi';
import { ToolsHeroMacros } from './tools-hero-macros';
import { ToolsHeroTdee } from './tools-hero-tdee';
import { ToolsWorking } from './tools-working';

/**
 * The results pane (Tools 5.3, shared 9.34): pinned at the top of the phone's scroller, the right column on
 * desktop. The hero, the side figures (TDEE), the round "Show the working" button and the fold behind it.
 */
export const ToolsResultsPane = ({
  m,
  stuck,
  paneRef,
  heroRef,
  foldRef,
}: {
  m: ToolsModel;
  stuck: boolean;
  paneRef: RefObject<HTMLElement | null>;
  heroRef: RefObject<HTMLElement | null>;
  foldRef: RefObject<HTMLElement | null>;
}) => {
  const foldId = useId();
  const headingId = useId();
  const cls = ['res', stuck ? 'stuck' : null, m.open ? 'open' : null].filter(Boolean).join(' ');
  return (
    <View ref={paneRef as never} render="section" aria-labelledby={headingId} className={cls}>
      <GlassDeckSurface depth="mid" radius={28} className="res-in">
        <View className="rbk" aria-hidden />
        {/* The hidden heading keeps 1 px in the flow, as the approved file's does (its measured pane is 97 tall). */}
        <Text render="h2" id={headingId} className="sr">
          Result
        </Text>
        <View className="top">
          <View ref={heroRef as never} className="hero">
            {m.calc === 'tdee' ? <ToolsHeroTdee m={m} /> : null}
            {m.calc === 'bmi' ? <ToolsHeroBmi m={m} /> : null}
            {m.calc === 'macros' ? <ToolsHeroMacros m={m} /> : null}
          </View>
          {m.desktop ? null : (
            <button
              type="button"
              className="more tb"
              aria-expanded={m.open}
              aria-controls={foldId}
              aria-label={m.open ? 'Hide the working' : 'Show the working'}
              onClick={m.toggleOpen}
            >
              <span className="turn">
                <GdIcon name="down" color="currentColor" />
              </span>
            </button>
          )}
        </View>
        <View ref={foldRef as never} id={foldId} className="fold">
          <View>
            <ToolsWorking m={m} />
          </View>
        </View>
      </GlassDeckSurface>
    </View>
  );
};
