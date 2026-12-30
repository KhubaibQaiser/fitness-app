'use client';

import { GdConfirmDialog } from '../../glass-deck/gd-confirm-dialog/gd-confirm-dialog';
import { DIETARY_ALLERGENS, DIETARY_RELIGIOUS } from '../dietary/dietary-catalog';
import { IntakeFoodSheet } from '../intake-deck/components/intake-food-sheet';
import { IntakeIcon } from '../intake-deck/components/intake-icon';
import { INTAKE_STYLE_HREF, intakeWebCss } from '../intake-deck/intake-web-css';
import { TaskFormAlert } from '../task-form/components/task-form-alert';
import { TaskFormBanners } from '../task-form/components/task-form-banners';
import { TaskFormFrame } from '../task-form/components/task-form-frame';
import { DietaryChipsWell } from './components/dietary-chips-well';
import { useDietaryForm } from './use-dietary-form';

const ALLERGIES = DIETARY_ALLERGENS.map((a) => ({
  code: `allergen:${a}`,
  type: 'ALLERGY_SEVERE' as const,
}));
const LIFESTYLE = DIETARY_RELIGIOUS.map((r) => ({
  code: `religious:${r}`,
  type: 'RELIGIOUS' as const,
}));

export const DietaryForm = ({ clientId, direct }: { clientId: string; direct: boolean }) => {
  const m = useDietaryForm({ clientId, direct });
  const { reduced } = m.form;
  const severe = ALLERGIES.filter((r) => m.has(r.code)).length;
  return (
    <TaskFormFrame
      form={m.form}
      title="Dietary profile"
      name={m.name}
      note={m.version === null ? undefined : `Version ${m.version}`}
      state={m.state}
      failed={{
        title:
          m.first === ''
            ? 'Could not load the dietary profile'
            : `Could not load ${m.first}'s dietary profile`,
        onRetry: m.retry,
      }}
      submit={{
        label: m.save.failure?.retry === true ? 'Try again' : 'Save profile',
        waitingLabel: 'Saving…',
        phase: m.phase,
        onPress: m.submit,
        boxRef: m.primary,
      }}
      leaving={m.leaving}
      say={m.say}
      alert=""
      over={
        <>
          <style href={INTAKE_STYLE_HREF} precedence="default">
            {intakeWebCss()}
          </style>
          <IntakeFoodSheet
            wide
            searchFirst={m.form.desktop}
            open={m.foods.open}
            chosen={m.foods.chosen}
            onToggle={m.foods.toggle}
            onClose={m.foods.hide}
          />
          <GdConfirmDialog
            open={m.hold.asking}
            title={m.hold.words.title}
            line={m.hold.words.line}
            keepLabel="Keep editing"
            dropLabel="Save and hold"
            onKeep={m.hold.keep}
            onDrop={m.hold.save}
          />
        </>
      }
    >
      <DietaryChipsWell
        m={m}
        icon="alert"
        title="Severe allergies"
        items={ALLERGIES}
        foot={
          severe === 0 ? (
            <span className="hlp c4">A severe allergy keeps those foods out of every plan.</span>
          ) : (
            <span className="hlp c4 sev">
              <IntakeIcon name="warn" size={16} stroke={2.2} />
              {`${severe} severe ${severe === 1 ? 'allergy' : 'allergies'} · kept out of every plan`}
            </span>
          )
        }
      />
      <DietaryChipsWell m={m} icon="food" title="Religious and lifestyle" items={LIFESTYLE} />
      <DietaryChipsWell
        m={m}
        icon="heart"
        title="Preferred foods"
        items={m.foods.items}
        onToggle={m.foods.remove}
        extra={
          <button
            ref={m.foods.addRef}
            type="button"
            className="chip add"
            data-press=""
            aria-haspopup="dialog"
            onClick={m.foods.show}
          >
            <IntakeIcon name="plus" size={16} stroke={2.2} />
            Add a food
          </button>
        }
        foot={
          <span className="hlp c4">
            The planner picks these more often. An allergy always wins.
          </span>
        }
      />
      <TaskFormBanners items={m.impact} reduced={reduced} />
      <TaskFormAlert words={m.save.failure} reduced={reduced} />
    </TaskFormFrame>
  );
};
