'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note/gd-empty-note';
import { GdFormPanel } from '../../glass-deck/gd-form-panel/gd-form-panel';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll/gd-screen-scroll';
import { IntakeBar } from './components/intake-bar';
import { IntakeCloseDialog } from './components/intake-close-dialog/intake-close-dialog';
import { IntakeCreateFailed } from './components/intake-create-failed';
import { IntakeErrorSummary } from './components/intake-error-summary';
import { IntakeFoodSheet } from './components/intake-food-sheet';
import { IntakeHead } from './components/intake-head';
import { IntakeResumedNote } from './components/intake-resumed-note';
import { IntakeStepClient } from './components/intake-step-body/components/intake-step-client';
import { IntakeStepControl } from './components/intake-step-body/components/intake-step-control';
import { IntakeStepDiet } from './components/intake-step-body/components/intake-step-diet';
import { IntakeStepGoal } from './components/intake-step-body/components/intake-step-goal';
import { IntakeStepReview } from './components/intake-step-body/components/intake-step-review';
import { IntakeStepBody } from './components/intake-step-body/intake-step-body';
import { IntakeWorkingPane } from './components/intake-working-pane';
import { intakeStepName } from './intake-values';
import { INTAKE_STYLE_HREF, intakeWebCss } from './intake-web-css';
import { useIntakeScreen } from './use-intake-screen';
import type { IntakeVisit } from './use-intake-visit';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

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
        <View render="section" aria-labelledby={titleId} className="col">
          <GdScreenScroll ref={m.scrollRef} wide foot="bar">
            <IntakeHead m={m} titleId={titleId} />
            <Text render="p" className="who">
              {m.resuming || m.failed ? null : (
                <span className="step-of">{`Step ${m.step} of 5 · ${intakeStepName(m.step)}`}</span>
              )}
            </Text>
            <IntakeResumedNote saved={m.resumedAt} />
            {m.failed ? null : <IntakeStepControl m={m} />}
            {m.failed ? null : (
              <View
                className={busy ? (m.resuming ? 'deck loading held' : 'deck loading') : 'deck rise'}
                aria-busy={busy}
              >
                <IntakeWorkingPane m={m} />
                <View className="lc">
                  <View className="main">
                    <GdFormPanel
                      contentKey={`step-${m.step}`}
                      direction={m.direction}
                      labelledBy={titleId}
                      ready={!busy}
                      panelRef={m.paneRef}
                    >
                      <View
                        className="x"
                        onBlur={m.leaveField}
                        {...(m.isCreating ? { inert: true } : {})}
                      >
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
                    </GdFormPanel>
                  </View>
                  <IntakeBar m={m} />
                </View>
              </View>
            )}
          </GdScreenScroll>
        </View>
      </View>
      {m.failed ? (
        <View role="alert" className="page-note" style={m.noteBox}>
          <GdEmptyNote
            icon="alert"
            title={m.failure.title}
            line={m.failure.line}
            action={{ label: 'Try again', onPress: m.retry }}
          />
        </View>
      ) : null}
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
