'use client';

import type { ViewStyle } from 'react-native';
import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import { gdWebStyle } from '../../../../glass-deck/gd-web-style';
import type { PlanMenuRow } from '../../plan-deck-draft';
import { usePlanDeckMenu } from '../../use-plan-deck-menu';

export type PlanMenuPlace = { top: number; end: number };

export const PlanDeckMenu = ({
  open,
  at,
  rows,
  pdf,
  onRow,
  onClose,
}: {
  open: boolean;
  at: PlanMenuPlace;
  rows: readonly PlanMenuRow[];
  pdf: { busy: boolean; error: string | null };
  onRow: (id: PlanMenuRow['id']) => void;
  onClose: () => void;
}) => {
  const m = usePlanDeckMenu(open, onClose);
  if (!m.mounted) return null;
  const position: ViewStyle & { '--top': string; '--end': string } = {
    '--top': `${at.top}px`,
    '--end': `${at.end}px`,
  };
  return (
    <View ref={m.hostRef} style={gdWebStyle({ display: 'contents' })}>
      <View aria-hidden className={m.shown ? 'mn-s on' : 'mn-s'} onPress={onClose} />
      <View className={m.shown ? 'mn on' : 'mn'} style={position}>
        <GlassDeckSurface depth="near" radius={m.desktop ? 24 : 32} className="mn-g">
          <View ref={m.ref} role="menu" aria-label="More actions" aria-hidden={!open || undefined}>
            {rows.map((r, i) => (
              <button
                key={r.id}
                ref={i === 0 ? m.first : undefined}
                type="button"
                role="menuitem"
                className={r.danger === true ? 'mi dng' : 'mi'}
                aria-disabled={r.disabled}
                aria-busy={r.id === 'pdf' ? pdf.busy : undefined}
                onClick={() => {
                  if (r.disabled !== true) onRow(r.id);
                }}
              >
                <GdIcon name={r.icon} color="currentColor" />
                <span>
                  {r.label}
                  {r.small === undefined ? null : <small>{r.small}</small>}
                </span>
              </button>
            ))}
          </View>
          {pdf.error === null ? null : (
            <p className="pl-e" role="alert">
              {pdf.error}
            </p>
          )}
        </GlassDeckSurface>
      </View>
    </View>
  );
};
