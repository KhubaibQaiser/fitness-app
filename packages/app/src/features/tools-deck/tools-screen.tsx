'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { ToolsGuides } from './tools-guides';
import { ToolsHead } from './tools-head';
import { ToolsInputsPane } from './tools-inputs-pane';
import { TOOLS_PANE_RADIUS } from './tools-pane';
import { ToolsResultsPane } from './tools-results-pane';
import { TOOLS_STYLE_HREF, toolsWebCss } from './tools-web-css';
import { useToolsDeck } from './use-tools-deck';
import type { ToolsCalc } from './use-tools-screen';

const CALCS = [
  { id: 'tdee', label: 'TDEE' },
  { id: 'bmi', label: 'BMI' },
  { id: 'macros', label: 'Macro split' },
] as const;

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

/**
 * Glass Deck Tools (docs/revamp/design/tools/design.md), web: the veiled sky, one column that scrolls with the
 * head, the offline pill and the deck (the calculator plate, the results pane that pins, the inputs pane), the
 * guides panel, and one live region. The navigation is the shell's.
 */
export const ToolsScreen = () => {
  const { m, motion, guides } = useToolsDeck();
  const titleId = useId();
  const root = ['gd-tools', m.reduced ? 'rm' : null].filter(Boolean).join(' ');
  return (
    <View className={root} data-gd-mode={m.theme}>
      <style href={GD_GLASS_STYLE_HREF} precedence="default">
        {glassDeckWebCss()}
      </style>
      <style href={TOOLS_STYLE_HREF} precedence="default">
        {toolsWebCss()}
      </style>
      <GlassDeckSky veil />
      {m.mounted ? (
        <View className="app">
          <View aria-labelledby={titleId} className="col">
            <GdScreenScroll
              ref={motion.refs.scroll as never}
              pinned={motion.stuck}
              pinRadius={TOOLS_PANE_RADIUS}
            >
              <ToolsHead titleId={titleId} guidesOpen={guides.open} onGuides={guides.show} />
              <View className={m.offline ? 'offl on' : 'offl'}>
                <View>
                  <View className="offl-in">
                    <GdOfflinePill words="Offline. The calculators still work." />
                  </View>
                </View>
              </View>
              <View
                testID="tools-block-deck"
                className={m.loading ? 'deck loading' : 'deck'}
                aria-busy={m.loading}
              >
                {m.failed ? null : (
                  <View ref={motion.refs.plate as never} className="plate">
                    <GdSegmented
                      variant="plate"
                      label="Calculator"
                      equal={!m.desktop}
                      buttonPadX={m.desktop ? 18 : 6}
                      items={CALCS}
                      value={m.calc}
                      onChange={(id) => m.setCalc(id as ToolsCalc)}
                    />
                  </View>
                )}
                {m.failed ? null : (
                  <ToolsResultsPane
                    m={m}
                    stuck={motion.stuck}
                    paneRef={motion.refs.res}
                    heroRef={motion.refs.hero}
                    foldRef={motion.refs.fold}
                  />
                )}
                <ToolsInputsPane m={m} paneRef={motion.refs.inp} />
              </View>
            </GdScreenScroll>
          </View>
        </View>
      ) : null}
      <ToolsGuides g={guides} failed={m.failed} retry={m.retry} />
      <View aria-live="polite" style={HIDDEN}>
        <Text>{m.say}</Text>
      </View>
    </View>
  );
};
