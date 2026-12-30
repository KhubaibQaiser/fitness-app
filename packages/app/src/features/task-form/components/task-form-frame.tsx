'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, glassDeckWebCss } from '@gymos/ui';
import { GdConfirmDialog } from '../../../glass-deck/gd-confirm-dialog/gd-confirm-dialog';
import { gdWebStyle } from '../../../glass-deck/gd-web-style';
import type { TaskFormLeaving } from '../task-form-leaving';
import { TaskFormPage } from '../task-form-page';
import type { TaskFormProps } from '../task-form-types';
import { TASK_FORM_STYLE_HREF, taskFormWebCss } from '../task-form-web-css';
import { useTaskFormRetryFocus } from '../use-task-form-retry-focus';
import { TaskFormPanel } from './task-form-panel';

export const TaskFormFrame = ({
  leaving,
  say,
  alert,
  over,
  ...props
}: TaskFormProps & {
  leaving: TaskFormLeaving;
  say: string;
  alert: string;
  over?: ReactNode;
}) => {
  const { form } = props;
  useTaskFormRetryFocus(props.state, form.ref);
  if (!form.drawn) return null;
  return (
    <View ref={form.hostRef} style={gdWebStyle({ display: 'contents' })}>
      <style href={GD_GLASS_STYLE_HREF} precedence="default">
        {glassDeckWebCss()}
      </style>
      <style href={TASK_FORM_STYLE_HREF} precedence="default">
        {taskFormWebCss()}
      </style>
      {form.desktop ? (
        <View className="gd-task" style={gdWebStyle({ display: 'contents' })}>
          <TaskFormPanel {...props} />
        </View>
      ) : (
        <View
          ref={form.ref}
          role="region"
          aria-labelledby={form.titleId}
          tabIndex={-1}
          className="gd-task pg"
        >
          <TaskFormPage {...props} />
        </View>
      )}
      {over}
      <GdConfirmDialog
        open={form.asking}
        title={leaving.title}
        line={leaving.line}
        keepLabel={leaving.keep}
        dropLabel={leaving.drop}
        onKeep={form.stay}
        onDrop={form.discard}
      />
      <View className="gd-task" style={gdWebStyle({ display: 'contents' })}>
        <p className="sr" aria-live="polite">
          {say}
        </p>
        <p className="sr" role="alert">
          {alert}
        </p>
      </View>
    </View>
  );
};
