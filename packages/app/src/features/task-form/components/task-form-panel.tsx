'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_BUTTON, GdIcon } from '@gymos/ui';
import { GdPressable } from '../../../glass-deck/gd-pressable/gd-pressable';
import type { TaskFormProps } from '../task-form-types';
import { TaskFormButtons } from './task-form-buttons';
import { TaskFormContent } from './task-form-content';

export const TaskFormPanel = (props: TaskFormProps) => {
  const { form, title, name, note, state } = props;
  const on = form.shown ? ' on' : '';
  const rise = state === 'loading' ? '' : ' rise';
  return (
    <>
      <View aria-hidden className={`scrim${on}`} onPress={form.requestLeave} />
      <GlassDeckSurface depth="near" radius={32} className={`panel${on}`}>
        <View
          ref={form.ref}
          role="dialog"
          aria-modal
          aria-labelledby={form.titleId}
          aria-busy={state === 'loading'}
          tabIndex={-1}
          className="pin"
        >
          <View className="shead">
            <h2 id={form.titleId} className="tt">
              {title}
            </h2>
            <GdPressable
              role="button"
              aria-label="Close"
              fill
              disabled={form.saving}
              onPress={form.requestLeave}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                ...(form.saving ? { opacity: GD_BUTTON.disabledOpacity } : {}),
              }}
              contentStyle={{ alignItems: 'center', justifyContent: 'center', borderRadius: 22 }}
            >
              <GdIcon name="x" color="currentColor" />
            </GdPressable>
          </View>
          <p className="hint">{note === undefined ? name : `${name} · ${note}`}</p>
          <View className={`body${rise}`}>
            <TaskFormContent {...props} />
          </View>
          {state === 'failed' ? null : (
            <View className={`btns${rise} two`}>
              <TaskFormButtons {...props} />
            </View>
          )}
        </View>
      </GlassDeckSurface>
    </>
  );
};
