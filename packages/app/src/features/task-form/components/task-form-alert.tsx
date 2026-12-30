'use client';

import { View } from 'tamagui';
import { IntakeIcon } from '../../intake-deck/components/intake-icon';
import { useTaskFormAlert } from '../use-task-form-alert';

export type TaskFormAlertWords = { title: string; sentence: string; retry: boolean };

export const TaskFormAlert = ({
  words,
  reduced,
}: {
  words: TaskFormAlertWords | null;
  reduced: boolean;
}) => {
  const ref = useTaskFormAlert(words, reduced);
  return words === null ? null : (
    <View ref={ref} className="alert msg-in">
      <span className="ic">
        <IntakeIcon name="warn" />
      </span>
      <span>
        <b>{words.title}</b>
        <span>{words.sentence}</span>
      </span>
    </View>
  );
};
