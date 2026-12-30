'use client';

import type { CSSProperties } from 'react';
import type { SafetyItem } from '../intake-safety';
import { useIntakeBannerHeight } from '../use-intake-banner-height';
import { IntakeIcon } from './intake-icon';

export const IntakeBanners = ({ items }: { items: readonly SafetyItem[] }) => {
  const ref = useIntakeBannerHeight(items.map((s) => s.key + s.title).join('|'));
  return (
    <span ref={ref} role="status" className="ban">
      {items.map((s) => {
        const tone: CSSProperties & { '--c': string } = { '--c': `var(--gd-${s.tone})` };
        return (
          <span key={s.key} className="bn" style={tone}>
            <IntakeIcon name={s.icon} size={16} stroke={2.2} />
            <span>
              <b>{s.title}</b>
              {s.sentence}
            </span>
          </span>
        );
      })}
    </span>
  );
};
