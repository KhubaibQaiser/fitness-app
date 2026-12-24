import type { ReactNode, Ref } from 'react';
import type { GdGoPhase } from '@gymos/ui';
import type { TaskForm } from './use-task-form';

export type TaskFormState = 'loading' | 'failed' | 'ready';

export type TaskFormProps = {
  form: TaskForm;
  title: string;
  name: string;
  note?: string | undefined;
  state: TaskFormState;
  failed: { title: string; onRetry: () => void };
  submit: {
    label: string;
    waitingLabel: string;
    phase: GdGoPhase;
    onPress: () => void;
    boxRef: Ref<HTMLElement>;
  };
  children: ReactNode;
};
