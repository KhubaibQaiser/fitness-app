'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { gdWebStyle } from '../../../glass-deck/gd-web-style';
import { IntakeIcon } from '../../intake-deck/components/intake-icon';
import { useTaskFormBanners } from '../use-task-form-banners';

export type TaskFormBanner = {
  key: string;
  tone: 'flag' | 'over';
  icon: 'warn' | 'alert' | 'heart';
  title: string;
  sentence: string;
};

export const TaskFormBanners = ({
  items,
  reduced,
  actions = {},
}: {
  items: readonly TaskFormBanner[];
  reduced: boolean;
  actions?: Record<string, ReactNode>;
}) => {
  const ref = useTaskFormBanners(items.map((b) => b.key + b.title).join('|'), reduced);
  return (
    <View ref={ref} role="status" className="ban">
      {items.map((b) => (
        <View
          key={b.key}
          className="bn msg-in"
          style={gdWebStyle({ '--c': `var(--gd-${b.tone})` })}
        >
          <span className="ic">
            {b.icon === 'alert' ? (
              <GdIcon name="alert" use="kind" color="currentColor" />
            ) : (
              <IntakeIcon name={b.icon} size={16} stroke={2.2} />
            )}
          </span>
          <span>
            <b>{b.title}</b>
            {b.sentence}{' '}
            {actions[b.key] === undefined ? null : <span aria-live="off">{actions[b.key]}</span>}
          </span>
        </View>
      ))}
    </View>
  );
};
