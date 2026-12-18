'use client';

import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import { PlanDeckGround } from './plan-deck-ground';
import { PlanDeckMoreSheet } from './plan-deck-more-sheet';
import { PlanDeckOptionSheet } from './plan-deck-option-sheet';
import { PlanDeckPage } from './plan-deck-page';
import { PlanDeckStrip } from './plan-deck-strip';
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

// The skeleton never rises: the entrance plays once, on the page that follows it (the same boxes in the route's
// `loading.tsx`, `PlanDeckLoading`).
/**
 * Glass Deck Plan screen, web (docs/revamp/design/plan/design.md), part 2: the frame and the plan read only. The
 * veiled sky and the light of the state behind one full-size pane of glass whose content scrolls inside it (O347);
 * the strip, the safety line, then the page by state; the option sheet. The navigation is the shell's.
 */
export const PlanDeckScreen = ({ clientId }: { clientId: string }) => {
  const m = usePlanDeck(clientId);
  const light = m.state.kind === 'plan' ? (m.view?.light ?? 'clear') : LIGHT[m.state.kind];
  return (
    <PlanDeckGround reduced={m.reduced} light={light}>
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
          <View
            key={m.arrival}
            className={m.reduced || m.state.kind === 'loading' ? 'pg' : 'pg rise'}
          >
            <PlanDeckPage m={m} />
          </View>
        </View>
      </GlassDeckSurface>
      <PlanDeckMoreSheet
        open={m.more.open}
        onClose={m.more.close}
        onClassic={m.more.onClassic}
        pdf={m.view?.pdf === true ? { busy: m.pdfBusy, error: m.pdfError, onPress: m.onPdf } : null}
      />
      <PlanDeckOptionSheet sheet={m.sheet.shown} open={m.sheet.open} onClose={m.sheet.close} />
      <View aria-live="polite" className="sr">
        <Text key={m.say.n}>{m.say.text}</Text>
      </View>
    </PlanDeckGround>
  );
};
