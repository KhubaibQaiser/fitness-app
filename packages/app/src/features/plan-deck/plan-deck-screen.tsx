'use client';

import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import { PlanDeckAddSheet } from './components/plan-deck-add-sheet/plan-deck-add-sheet';
import { PlanDeckConfirm } from './components/plan-deck-confirm/plan-deck-confirm';
import { PlanDeckGround } from './components/plan-deck-ground/plan-deck-ground';
import { PlanDeckLeaveSheet } from './components/plan-deck-leave-sheet';
import { PlanDeckLive } from './components/plan-deck-live';
import { PlanDeckMenu } from './components/plan-deck-menu/plan-deck-menu';
import { PlanDeckOptionSheet } from './components/plan-deck-option-sheet/plan-deck-option-sheet';
import { PlanDeckReasonSheet } from './components/plan-deck-reason-sheet/plan-deck-reason-sheet';
import { PlanDeckRenameSheet } from './components/plan-deck-rename-sheet';
import { PlanDeckReviewSheet } from './components/plan-deck-review-sheet/plan-deck-review-sheet';
import { PlanDeckSaveBar } from './components/plan-deck-save-bar';
import { PlanDeckStamp } from './components/plan-deck-stamp';
import { PlanDeckStrip } from './components/plan-deck-strip';
import { PlanDeckVersionSheet } from './components/plan-deck-version-sheet/plan-deck-version-sheet';
import { PlanDeckPage } from './plan-deck-page';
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
      <GlassDeckSurface depth="mid" radius={28} className={m.stamped ? 'pane done' : 'pane'}>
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
            onMore={m.more.rows.length === 0 ? null : m.more.show}
            moreOpen={m.more.open}
          />
          {m.safety === null ? null : (
            <View className="care in">
              <View>
                <GdIcon name="alert" use="kind" color="currentColor" />
              </View>
              <Text>{m.safety}</Text>
            </View>
          )}
          <View
            key={m.arrival}
            className={m.reduced || m.state.kind === 'loading' ? 'pg' : 'pg rise'}
          >
            <PlanDeckPage m={m} />
          </View>
          <PlanDeckSaveBar
            bar={m.bar}
            returnFocus={m.refs.review}
            onAct={m.save.onAct}
            onDiscard={m.save.onDiscard}
          />
        </View>
        <PlanDeckStamp />
      </GlassDeckSurface>
      <PlanDeckMenu
        open={m.more.open}
        at={m.more.at}
        rows={m.more.rows}
        pdf={{ busy: m.pdfBusy, error: m.pdfError }}
        onRow={m.more.onRow}
        onClose={m.more.close}
      />
      <PlanDeckRenameSheet r={m.draft.rename} />
      <PlanDeckConfirm
        open={m.draft.discard.open}
        title={m.draft.discard.title}
        line={m.draft.discard.line}
        error={m.draft.discard.error}
        failure={m.draft.discard.failure}
        busy={m.draft.discard.busy}
        moved={m.draft.discard.moved}
        keepLabel="Keep draft"
        actLabel="Discard draft"
        busyLabel="Discarding…"
        onKeep={m.draft.discard.keep}
        onAct={m.draft.discard.act}
      />
      <PlanDeckConfirm
        open={m.meals.open}
        title="Replace all the meals?"
        line="Your changes to this draft will be lost. The targets and the rules stay."
        error={m.meals.error}
        busy={false}
        waits={m.meals.waits}
        moved={false}
        keepLabel="Keep this draft"
        actLabel="Replace meals"
        busyLabel="Replace meals"
        onKeep={m.meals.keep}
        onAct={m.meals.act}
      />
      <PlanDeckConfirm
        open={m.snacks.remove.open}
        title={m.snacks.remove.title}
        line="Its options go, and the other meals are refitted to cover its calories."
        error=""
        failure={m.snacks.remove.failure}
        busy={m.snacks.remove.busy}
        moved={false}
        keepLabel="Keep snack"
        actLabel="Remove snack"
        busyLabel="Removing…"
        onKeep={m.snacks.remove.keep}
        onAct={m.snacks.remove.act}
      />
      <PlanDeckReasonSheet r={m.snacks.reason} />
      <PlanDeckReasonSheet r={m.adding.reason} />
      <PlanDeckReasonSheet r={m.edit.reason} />
      <PlanDeckAddSheet c={m.adding.choice} />
      <PlanDeckOptionSheet
        sheet={m.sheet.shown}
        fresh={m.sheet.fresh}
        open={m.sheet.open}
        food={m.sheet.food}
        edit={m.edit}
        say={m.say}
        onSay={m.onSay}
        onRemove={m.sheet.remove}
        onClose={m.sheet.close}
      />
      <PlanDeckConfirm
        open={m.adding.remove.open}
        title={m.adding.remove.title}
        line={m.adding.remove.line}
        error={m.adding.remove.error}
        busy={false}
        moved={m.adding.remove.moved}
        keepLabel="Keep option"
        actLabel="Remove option"
        busyLabel="Remove option"
        onKeep={m.adding.remove.keep}
        onAct={m.adding.remove.act}
      />
      <PlanDeckConfirm
        {...m.save.asked}
        error=""
        busy={false}
        busyLabel={m.save.asked.actLabel}
        moved={false}
        returnFocus={m.refs.review}
      />
      <PlanDeckLeaveSheet m={m.leaving} />
      <PlanDeckVersionSheet v={m.version} />
      <PlanDeckReviewSheet p={m.publish} say={m.say} />
      <PlanDeckLive say={m.say} />
    </PlanDeckGround>
  );
};
