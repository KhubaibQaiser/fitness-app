'use client';

import type { ReactNode } from 'react';
import type { Restriction } from '@gymos/contracts';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import { IntakeChip } from '../../intake-deck/components/intake-chip';
import { IntakeIcon } from '../../intake-deck/components/intake-icon';
import { dietaryLabel } from '../dietary-edits';
import type { DietaryForm } from '../use-dietary-form';

export const DietaryChipsWell = ({
  m,
  icon,
  title,
  items,
  onToggle = m.toggle,
  extra,
  foot,
}: {
  m: DietaryForm;
  icon: 'alert' | 'food' | 'heart';
  title: string;
  items: readonly Restriction[];
  onToggle?: (item: Restriction) => void;
  extra?: ReactNode;
  foot?: ReactNode;
}) => {
  return (
    <GdWellSection
      title={title}
      {...(icon === 'heart'
        ? { glyph: <IntakeIcon name="heart" size={14} stroke={2.2} /> }
        : { icon })}
    >
      <span className="chips" role="group" aria-label={title}>
        {items.map((r) => (
          <IntakeChip
            key={r.code}
            label={dietaryLabel(r)}
            on={m.has(r.code)}
            onToggle={() => onToggle(r)}
          />
        ))}
        {extra}
      </span>
      {foot}
    </GdWellSection>
  );
};
