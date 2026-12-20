'use client';

import type { CSSProperties } from 'react';
import { IntakeIcon } from './intake-icon';
import type { SafetyItem } from './intake-safety';

/** The safety lines under the working (design 5.5): the state's icon and its title in its colour, 4 apart. */
export const IntakeSafetyLines = ({ items }: { items: readonly SafetyItem[] }) =>
  items.length === 0 ? null : (
    <span className="lines">
      {items.map((s) => {
        const tone: CSSProperties & { '--c': string } = { '--c': `var(--gd-${s.tone})` };
        return (
          <span key={s.key} className="kind" style={tone}>
            <IntakeIcon name={s.icon} size={16} stroke={2.2} />
            {s.title}
          </span>
        );
      })}
    </span>
  );
