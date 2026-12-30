'use client';

import { Fragment } from 'react';
import { View } from 'tamagui';
import { PlanDeckAddSnack } from './components/plan-deck-add-sheet/components/plan-deck-add-snack';
import { PlanDeckHead } from './components/plan-deck-head/plan-deck-head';
import { PlanDeckMeal } from './components/plan-deck-meal/plan-deck-meal';
import { PlanDeckNameField } from './components/plan-deck-name-field';
import { PlanDeckNote } from './components/plan-deck-note';
import { PlanDeckReasonField } from './components/plan-deck-reason-field';
import { PlanDeckSide } from './components/plan-deck-side/plan-deck-side';
import { PlanDeckSkeletonMeals } from './components/plan-deck-skeleton-meals';
import { PlanDeckSkeletonHead } from './components/plan-deck-skeleton/plan-deck-skeleton';
import { PlanDeckSnackCard } from './components/plan-deck-snack-card';
import { PlanDeckStageLine } from './components/plan-deck-stage-line';
import { lostWithThePlan } from './plan-deck-save-words';
import { READ_FAILURE_LINE } from './plan-deck-view';
import type { PlanDeckModel } from './use-plan-deck';

const n = (i: number) => ({ '--n': i }) as never;

/** The page under the strip, by state (design 6). */
export const PlanDeckPage = ({ m }: { m: PlanDeckModel }) => {
  const s = m.state;
  switch (s.kind) {
    case 'loading':
      return (
        <>
          <PlanDeckSkeletonHead n={0} />
          <PlanDeckSkeletonMeals n={1} />
        </>
      );
    case 'generating':
      return (
        <>
          <PlanDeckStageLine stage={m.stage} />
          <PlanDeckSkeletonMeals n={1} />
        </>
      );
    case 'error':
      return (
        <PlanDeckNote
          icon="alert"
          title="Couldn't load this plan"
          line={
            m.lostChanges === 0
              ? READ_FAILURE_LINE[s.failure]
              : `${READ_FAILURE_LINE[s.failure]} ${lostWithThePlan(m.lostChanges)}`
          }
          action={
            s.failure === 'missing' || s.failure === 'denied'
              ? { label: 'Back to the client', onPress: m.onBack }
              : { label: 'Try again', onPress: m.retry }
          }
        />
      );
    case 'nogoal':
      return (
        <PlanDeckNote
          icon="target"
          title="A plan starts with a goal"
          line="Targets and plans are worked out from it."
          action={{ label: 'Set goal', onPress: () => m.go(m.hrefs.goal) }}
        />
      );
    case 'none':
      return (
        <PlanDeckNote
          icon="doc"
          title="No meal plan yet"
          line="A draft is built from the goal and the dietary profile, with options for each meal."
          action={{ label: 'Generate draft plan', onPress: m.onGenerate }}
        >
          <PlanDeckNameField
            value={m.planName.value}
            onChange={m.planName.set}
            onSubmit={m.onGenerate}
          />
        </PlanDeckNote>
      );
    case 'gate':
      return (
        <PlanDeckNote
          icon="alert"
          title="This client needs your override"
          line={s.line}
          action={{
            label:
              m.newDraft.gate === null ? 'Override and generate' : 'Override and start the draft',
            onPress: m.onOverride,
          }}
          link={
            m.newDraft.gate !== null
              ? { label: 'Keep the live plan', onPress: m.newDraft.keep }
              : m.meals.gate === null
                ? undefined
                : { label: 'Keep this draft', onPress: m.meals.keep }
          }
        >
          <PlanDeckReasonField
            value={m.gate.value}
            error={m.gate.error}
            fieldRef={m.gate.ref}
            onChange={m.gate.set}
          />
        </PlanDeckNote>
      );
    case 'failed':
      return (
        <PlanDeckNote
          icon="alert"
          title="Couldn't fit these targets"
          line="The allowed foods cannot reach this goal's targets inside the portion limits. Try again for a different mix, or change the goal."
          action={{ label: 'Try again', onPress: m.onRetryGenerate }}
          link={{ label: 'Edit the goal', onPress: () => m.go(m.hrefs.goal) }}
        />
      );
    case 'refused':
      return (
        <PlanDeckNote
          icon="alert"
          title="Couldn't build a draft"
          line={s.line}
          action={s.retry ? { label: 'Try again', onPress: m.onRetryGenerate } : undefined}
        />
      );
    case 'plan': {
      const v = m.view;
      if (v === null) throw new Error('PlanDeckPage: a plan state without its view');
      return (
        <>
          <View className="hd in" style={n(0)}>
            <PlanDeckHead
              v={v}
              planLine={m.planLine}
              notice={m.notice}
              draftFailure={m.newDraft.failure}
              onReread={m.stale && m.bar?.kind !== 'unread' ? m.retry : null}
              review={m.review}
              reviewRef={m.refs.review}
            />
          </View>
          <View className="r-main" style={n(1)}>
            <section
              className={m.save.isReading ? 'meals hold9' : 'meals'}
              aria-busy={m.save.isReading || undefined}
              inert={m.save.isReading}
            >
              {v.meals.map((meal, at) => (
                <Fragment key={meal.key}>
                  {at < v.meals.length - 1 || m.snacks.card === null ? null : (
                    <PlanDeckSnackCard card={m.snacks.card} onAgain={m.snacks.again} />
                  )}
                  <PlanDeckMeal
                    m={meal}
                    chosen={m.options.chosen(meal)}
                    slide={m.options.slide(meal.key)}
                    onChoose={(key) => m.options.choose(meal, key)}
                    bump={m.edit.bump}
                    work={m.adding.workOf(meal)}
                    failed={m.edit.failedIn(meal)}
                    isChecking={m.edit.isChecking}
                    onCheckAgain={m.edit.hasNoAnswer ? m.edit.checkAgain : null}
                    isHeld={m.snacks.isHeld}
                    isWaiting={m.snacks.isWaiting}
                    onRemove={
                      meal.isSnack && m.snacks.canRemove
                        ? () =>
                            m.snacks.remove.show({ mealIndex: Number(meal.key), name: meal.name })
                        : null
                    }
                    onOpen={m.sheet.show}
                    onAdd={() => m.adding.show(meal.key)}
                    onAgain={() => m.adding.again(meal.key)}
                    onSelf={() => m.adding.self(meal.key)}
                    onUndo={() => void m.adding.undo()}
                  />
                </Fragment>
              ))}
            </section>
            {m.snacks.canAdd ? (
              <PlanDeckAddSnack isWaiting={m.snacks.isWaiting} onAdd={m.snacks.add} />
            ) : null}
          </View>
          <aside className="r-side" aria-label="Details" style={n(2)}>
            <PlanDeckSide
              rows={v.keptOut}
              versions={v.versions}
              onEdit={() => m.go(m.hrefs.diet)}
              onVersion={m.version.show}
            />
          </aside>
        </>
      );
    }
  }
};
