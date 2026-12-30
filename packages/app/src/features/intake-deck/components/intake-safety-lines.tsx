'use client';

import type { CSSProperties } from 'react';
import type { SafetyItem } from '../intake-safety';
import { IntakeIcon } from './intake-icon';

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
