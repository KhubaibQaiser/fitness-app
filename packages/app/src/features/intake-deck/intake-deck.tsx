'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdFormPanel } from '../../glass-deck/gd-form-panel';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { IntakeBar } from './intake-bar';
import { IntakeCloseDialog } from './intake-close-dialog';
import { IntakeCreateFailed } from './intake-create-failed';
import { IntakeErrorSummary } from './intake-error-summary';
import { IntakeFoodSheet } from './intake-food-sheet';
import { IntakeHead } from './intake-head';
import { IntakeResumedNote } from './intake-resumed-note';
import { IntakeStepBody } from './intake-step-body';
import { IntakeStepClient } from './intake-step-client';
import { IntakeStepControl } from './intake-step-control';
import { IntakeStepDiet } from './intake-step-diet';
import { IntakeStepGoal } from './intake-step-goal';
import { IntakeStepReview } from './intake-step-review';
import { intakeStepName } from './intake-values';
import { INTAKE_STYLE_HREF, intakeWebCss } from './intake-web-css';
import { IntakeWorkingPane } from './intake-working-pane';
import { useIntakeScreen } from './use-intake-screen';
import type { IntakeVisit } from './use-intake-visit';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

/**
 * Glass Deck new client intake (docs/revamp/design/intake/design.md), web: the veiled sky, one column that scrolls
 * with the head, the line under the title (phone) or the step control (from 1024), and the deck: the working, the
 * form pane that exchanges its step, and the action bar. The navigation is the shell's; the phone dock steps away.
 */
export const IntakeDeck = ({ visit }: { visit: IntakeVisit }) => {
  const m = useIntakeScreen(visit);
  const titleId = useId();
  const busy = m.loading || !m.mounted;
  return (
    <View className={m.reduced ? 'gd-intake rm' : 'gd-intake'}>
      <style href={GD_GLASS_STYLE_HREF} precedence="default">
        {glassDeckWebCss()}
      </style>
      <style href={INTAKE_STYLE_HREF} precedence="default">
        {intakeWebCss()}
      </style>
      <GlassDeckSky veil />
      <View className="app">
        <View render="main" aria-labelledby={titleId} className="col">
          <GdScreenScroll ref={m.scrollRef} wide foot="bar">
            <IntakeHead m={m} titleId={titleId} />
            <Text render="p" className="who">
              {m.desktop || m.resuming ? '' : `Step ${m.step} of 5 · ${intakeStepName(m.step)}`}
            </Text>
            <IntakeResumedNote saved={m.resumedAt} />
            {m.desktop && !m.failed ? <IntakeStepControl m={m} /> : null}
            <View
              className={busy ? (m.resuming ? 'deck loading held' : 'deck loading') : 'deck rise'}
              aria-busy={busy}
            >
              {m.failed ? null : <IntakeWorkingPane m={m} />}
              <View className="lc">
                <View className="main">
                  <GdFormPanel
                    contentKey={m.failed ? 'failed' : `step-${m.step}`}
                    direction={m.direction}
                    labelledBy={titleId}
                    ready={!busy}
                    panelRef={m.paneRef}
                  >
                    {m.failed ? (
                      <View role="alert" className="enote">
                        <GdEmptyNote
                          icon="alert"
                          title={m.failure.title}
                          line={m.failure.line}
                          action={{ label: 'Try again', onPress: m.retry }}
                        />
                      </View>
                    ) : (
                      // Leaving any field of the step saves the draft (O437).
                      <View
                        className="x"
                        onBlur={m.leaveField}
                        {...(m.isCreating ? { inert: true } : {})}
                      >
                        {/* The error summary's place above the step (section 6); on the review it is at the foot. */}
                        {m.step === 5 ? null : (
                          <View className="serr">
                            <IntakeErrorSummary m={m} />
                          </View>
                        )}
                        <View className="x2">
                          {m.step === 1 ? <IntakeStepClient m={m} /> : null}
                          {m.step === 2 ? <IntakeStepBody m={m} /> : null}
                          {m.step === 3 ? <IntakeStepGoal m={m} /> : null}
                          {m.step === 4 ? <IntakeStepDiet m={m} /> : null}
                          {m.step === 5 ? <IntakeStepReview m={m} /> : null}
                        </View>
                        {m.step === 5 ? (
                          <View className="serr">
                            <IntakeCreateFailed m={m} />
                          </View>
                        ) : null}
                      </View>
                    )}
                  </GdFormPanel>
                </View>
                {m.failed ? null : <IntakeBar m={m} />}
              </View>
            </View>
          </GdScreenScroll>
        </View>
      </View>
      {/* Mounted with step 4 only, so the food search asks nothing before it. */}
      {m.step === 4 ? (
        <IntakeFoodSheet
          open={m.foodSheet}
          chosen={m.preferredIds}
          onToggle={m.toggleFood}
          onClose={m.closeFoodSheet}
        />
      ) : null}
      <IntakeCloseDialog
        leaving={m.leaving}
        name={m.values.name}
        step={m.step}
        isSigned={m.creation.isSigned}
      />
      <View aria-live="polite" style={HIDDEN}>
        <Text>{m.say}</Text>
      </View>
      <View role="alert" style={HIDDEN}>
        <Text>{m.alert}</Text>
        <Text>{m.saveAlert}</Text>
      </View>
    </View>
  );
};
