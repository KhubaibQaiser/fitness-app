'use client';

import { View } from 'tamagui';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import type { TaskFormProps } from '../task-form-types';

export const TaskFormButtons = ({ form, submit }: Pick<TaskFormProps, 'form' | 'submit'>) => {
  const height = form.desktop ? 52 : 48;
  const radius = form.desktop ? 16 : 18;
  return (
    <>
      <View className="a-no">
        <GdButton
          kind="cancel"
          label="Cancel"
          disabled={form.saving}
          box={{ height, radius, padX: form.desktop ? 16 : 20, type: { size: 15, line: 24 } }}
          onPress={form.requestLeave}
        />
      </View>
      <span className="a-go" ref={submit.boxRef}>
        <GdButton
          kind="primary"
          bare
          label={submit.label}
          box={{ height, radius }}
          form={{ phase: submit.phase, waitingLabel: submit.waitingLabel }}
          onPress={submit.onPress}
        />
      </span>
    </>
  );
};
