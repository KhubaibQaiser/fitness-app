'use client';

import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_GLASS_STYLE_HREF, GdIcon, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { PlanDeckMoreSheet } from './plan-deck-more-sheet';
import { PlanDeckOptionSheet } from './plan-deck-option-sheet';
import { PlanDeckPage } from './plan-deck-page';
import { PlanDeckStrip } from './plan-deck-strip';
import { PLAN_DECK_STYLE_HREF, planDeckWebCss } from './plan-deck-web-css';
import { usePlanDeck } from './use-plan-deck';

/** The light behind the glass by state (3.6). */
const LIGHT = {
  loading: 'clear',
  none: 'clear',
  nogoal: 'clear',
  generating: 'draft',
  gate: 'over',
  failed: 'over',
  refused: 'over',
  error: 'over',
} as const;

/**
 * Glass Deck Plan screen, web (docs/revamp/design/plan/design.md), part 2: the frame and the plan read only. The
 * veiled sky and the light of the state behind one full-size pane of glass whose content scrolls inside it (O347);
 * the strip, the safety line, then the page by state; the option sheet. The navigation is the shell's.
 */
export const PlanDeckScreen = ({ clientId }: { clientId: string }) => {
  const m = usePlanDeck(clientId);
  const light = m.state.kind === 'plan' ? (m.view?.light ?? 'clear') : LIGHT[m.state.kind];
  return (
    <View className={`gd-pl${m.reduced ? ' rm' : ''}`}>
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
      <GlassDeckSurface depth="mid" radius={28} className="pane">
        <View
          ref={m.refs.scroller as never}
          className={m.stuck ? 'c-in stuck' : 'c-in'}
          role="article"
          aria-label="Meal plan"
          aria-busy={m.busy}
        >
          <PlanDeckStrip
            name={m.name}
            onBack={m.onBack}
            onMore={m.more.show}
            moreOpen={m.more.open}
          />
          {m.safety === null ? null : (
            <View className="care in">
              <View>
                <GdIcon name="alert" use="kind" color="currentColor" />
              </View>
              <span>{m.safety}</span>
            </View>
          )}
          <View key={m.arrival} className={m.reduced ? 'pg' : 'pg rise'}>
            <PlanDeckPage m={m} />
          </View>
        </View>
      </GlassDeckSurface>
      <PlanDeckMoreSheet open={m.more.open} onClose={m.more.close} onClassic={m.more.onClassic} />
      <PlanDeckOptionSheet sheet={m.sheet.shown} open={m.sheet.open} onClose={m.sheet.close} />
      <View aria-live="polite" className="sr">
        <Text key={m.say.n}>{m.say.text}</Text>
      </View>
    </View>
  );
};
