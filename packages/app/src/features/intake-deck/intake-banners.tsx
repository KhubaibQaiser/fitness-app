'use client';

import type { CSSProperties } from 'react';
import { IntakeIcon } from './intake-icon';
import type { SafetyItem } from './intake-safety';
import { useIntakeBannerHeight } from './use-intake-banner-height';

/**
 * The safety banners (design 5.10): alert wells in the state's colour, one under another, 8 apart, in a `status`
 * region; each fades in and drops from −4 px, and the block's height runs old to new (7.7). Empty, it takes no room.
 */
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
