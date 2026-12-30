'use client';

import { View } from 'tamagui';
import { GdEmptyNote } from '../../../glass-deck/gd-empty-note/gd-empty-note';
import type { TaskFormProps } from '../task-form-types';

export const TaskFormContent = ({
  state,
  failed,
  submit,
  children,
}: Pick<TaskFormProps, 'state' | 'failed' | 'submit' | 'children'>) =>
  state === 'failed' ? (
    <View role="alert">
      <GdEmptyNote
        inFlow
        icon="alert"
        title={failed.title}
        line="Check your connection, then try again."
        action={{ label: 'Try again', onPress: failed.onRetry }}
      />
    </View>
  ) : (
    <View
      className={state === 'loading' ? 'main x loading' : 'main x'}
      {...(state === 'loading' || submit.phase !== 'idle' ? { inert: true } : {})}
    >
      {children}
    </View>
  );
