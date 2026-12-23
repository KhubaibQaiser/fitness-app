'use client';

import { DateField } from '@gymos/ui';
import { TaskFormAlert } from '../task-form/task-form-alert';
import { TaskFormFrame } from '../task-form/task-form-frame';
import { useVitalsForm } from './use-vitals-form';
import { VitalsBodyWell } from './vitals-body-well';
import { VitalsMoreWell } from './vitals-more-well';
import { VitalsOlderNote } from './vitals-older-note';

export const VitalsForm = ({ clientId, direct }: { clientId: string; direct: boolean }) => {
  const m = useVitalsForm({ clientId, direct });
  return (
    <TaskFormFrame
      form={m.form}
      title="Weigh-in and vitals"
      name={m.name}
      state={m.state}
      failed={{
        title: m.first === '' ? 'Could not load the vitals' : `Could not load ${m.first}'s vitals`,
        onRetry: m.retry,
      }}
      submit={{
        label: m.save.failure?.retry === true ? 'Try again' : 'Save vitals',
        waitingLabel: 'Saving…',
        phase: m.phase,
        onPress: m.submit,
        boxRef: m.primary,
      }}
      leaveLine={m.leaveLine}
      say={m.say}
      alert={m.alert}
    >
      <span className="day">
        <DateField
          label="Measured on"
          value={m.date.value}
          onChange={m.date.onChange}
          helper={m.date.helper}
          minDate={m.date.min}
          maxDate={m.date.max}
        />
        <VitalsOlderNote words={m.date.note} />
      </span>
      <VitalsBodyWell m={m} />
      <VitalsMoreWell m={m} />
      <TaskFormAlert words={m.save.failure} reduced={m.form.reduced} />
    </TaskFormFrame>
  );
};
