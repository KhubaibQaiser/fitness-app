'use client';

import { View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, glassDeckWebCss } from '@gymos/ui';
import { GdConfirmDialog } from '../../glass-deck/gd-confirm-dialog/gd-confirm-dialog';
import { gdWebStyle } from '../../glass-deck/gd-web-style';
import { TaskFormPage } from './task-form-page';
import { TaskFormPanel } from './task-form-panel';
import type { TaskFormProps } from './task-form-types';
import { TASK_FORM_STYLE_HREF, taskFormWebCss } from './task-form-web-css';

export const TaskFormFrame = ({
  leaveLine,
  say,
  alert,
  ...props
}: TaskFormProps & { leaveLine: string; say: string; alert: string }) => {
  const { form } = props;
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
      <GdConfirmDialog
        open={form.asking}
        title="Discard changes?"
        line={leaveLine}
        keepLabel="Keep editing"
        dropLabel="Discard"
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
