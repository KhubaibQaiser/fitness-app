'use client';

import { GdGoal } from '../../glass-deck/gd-goal/gd-goal';
import { BirthDateConfirm } from '../client-birth-date/birth-date-confirm';
import { TaskFormAlert } from '../task-form/components/task-form-alert';
import { TaskFormBanners } from '../task-form/components/task-form-banners';
import { TaskFormFrame } from '../task-form/components/task-form-frame';
import { GoalActivityWell } from './components/goal-activity-well';
import { GoalBirthDateLink } from './components/goal-birth-date-link';
import { GoalChoice } from './components/goal-choice';
import { GoalWeights } from './components/goal-weights';
import { useGoalForm } from './use-goal-form';

export const GoalForm = ({ clientId, direct }: { clientId: string; direct: boolean }) => {
  const m = useGoalForm({ clientId, direct });
  const { reduced } = m.form;
  return (
    <TaskFormFrame
      form={m.form}
      title={m.editing || !m.ready ? 'Edit goal' : 'Set goal'}
      name={m.name}
      state={m.state}
      failed={{
        title: m.first === '' ? 'Could not load the goal' : `Could not load ${m.first}'s goal`,
        onRetry: m.retry,
      }}
      submit={{
        label: m.save.failure?.retry === true ? 'Try again' : 'Save goal',
        waitingLabel: 'Saving…',
        phase: m.phase,
        onPress: m.submit,
        boxRef: m.primary,
      }}
      leaving={m.leaving}
      say={m.say}
      alert={m.alert}
      over={<BirthDateConfirm m={m.birthDate} />}
    >
      <TaskFormBanners
        items={m.fileBanners}
        reduced={reduced}
        actions={{ dob: <GoalBirthDateLink m={m.birthDate} /> }}
      />
      <GoalActivityWell m={m} />
      <GdGoal
        required
        calm
        hideEmptyValue={m.ready}
        desktop={false}
        pace={m.figures.pace}
        preset={m.values.preset}
        tdeeKcal={m.figures.preview?.tdeeKcal ?? null}
        weightUnit={m.units.weight}
        emptyHint={m.figures.hint}
        onPreset={(preset) => m.edit({ preset, rate: 'STANDARD', targetKcal: null }, 'goal')}
        onRate={(rate) => m.edit({ rate, targetKcal: null })}
        onTarget={(targetKcal, rate) => m.edit({ targetKcal, rate })}
        choice={<GoalChoice m={m} />}
        field={<GoalWeights m={m} />}
        foot={<TaskFormBanners items={m.paceBanners} reduced={reduced} />}
      />
      <TaskFormAlert words={m.save.failure} reduced={reduced} />
    </TaskFormFrame>
  );
};
