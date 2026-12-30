'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon, GlassDeckSky } from '@gymos/ui';
import { GdFormPanel } from '../../glass-deck/gd-form-panel/gd-form-panel';
import { GdIconButton } from '../../glass-deck/gd-icon-button';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll/gd-screen-scroll';
import { TaskFormButtons } from './components/task-form-buttons';
import { TaskFormContent } from './components/task-form-content';
import type { TaskFormProps } from './task-form-types';

export const TaskFormPage = (props: TaskFormProps) => {
  const { form, title, name, note, state } = props;
  const rise = state === 'loading' ? '' : ' rise';
  const Who = name === '' ? 'p' : 'h2';
  return (
    <>
      <GlassDeckSky veil />
      <View className="app">
        <View className="col">
          <GdScreenScroll wide foot="bar">
            <View className="head">
              <View className={form.saving ? 'hb off' : 'hb'}>
                <GdIconButton
                  name={name === '' ? 'Back' : `Back to ${name}`}
                  seat={44}
                  disabled={form.saving}
                  onPress={form.requestLeave}
                >
                  <GdIcon name="leftArrow" color="currentColor" />
                </GdIconButton>
              </View>
              <h1 id={form.titleId} className="tt">
                {title}
              </h1>
            </View>
            <Who className="who">
              {name}
              {note === undefined ? null : <span className="nt">{` · ${note}`}</span>}
            </Who>
            <View className="deck" aria-busy={state === 'loading'}>
              <View className={rise}>
                <GdFormPanel
                  contentKey={state === 'failed' ? 'failed' : 'form'}
                  labelledBy={form.titleId}
                  ready={state !== 'loading'}
                >
                  <TaskFormContent {...props} />
                </GdFormPanel>
              </View>
              {state === 'failed' ? null : (
                <View className={`bar${rise} two`}>
                  <GlassDeckSurface depth="mid" tint="g1" radius={26} className="bar-in">
                    <TaskFormButtons {...props} />
                  </GlassDeckSurface>
                </View>
              )}
            </View>
          </GdScreenScroll>
        </View>
      </View>
    </>
  );
};
