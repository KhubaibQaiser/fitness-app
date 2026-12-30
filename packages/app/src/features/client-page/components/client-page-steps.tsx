'use client';

import type { CSSProperties } from 'react';
import type { ViewStyle } from 'react-native';
import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_RADIUS_ROUND, GdIcon } from '@gymos/ui';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import type { BirthDate } from '../../client-birth-date/use-birth-date';
import type { Step } from '../client-page-view';
import { ClientPageBirthDateStep } from './client-page-birth-date-step';

/** The arrival's deal (7.1 step 2, shared 10.11): the back plate first from 80 ms, 70 ms apart. */
const DEAL_FROM_MS = 80;
const DEAL_GAP_MS = 70;

/**
 * The next-steps stack (design 5.4, shared 9.24): the front plate says one thing and offers one action; the
 * rest wait behind it, inert. Nothing waiting: the calm line. An action with no screen yet (the signature)
 * shows its words and cannot run until its flow is built.
 */
export const ClientPageSteps = ({
  steps,
  calmNext,
  offTrack,
  deal,
  desktop,
  birthDate,
  onGo,
}: {
  steps: readonly Step[];
  calmNext: string | null;
  offTrack: boolean;
  deal: boolean;
  desktop: boolean;
  birthDate: BirthDate;
  onGo: (href: string) => void;
}) => {
  if (steps.length === 0) {
    const style: ViewStyle & { '--dl': string; '--dy': string } = {
      '--dl': `${DEAL_FROM_MS}ms`,
      '--dy': '8px',
    };
    return (
      <View className={deal ? 'calm rise' : 'calm'} style={style}>
        <span className="e-ic">
          <GlassDeckSurface
            depth="far"
            radius={GD_RADIUS_ROUND}
            style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
          >
            <GdIcon name={offTrack ? 'se' : 'check'} color="currentColor" />
          </GlassDeckSurface>
        </span>
        <View>
          <Text render="b">
            {offTrack ? 'Progress is off track for the goal.' : 'Nothing is waiting'}
          </Text>
          {calmNext === null ? null : <Text>{calmNext}</Text>}
        </View>
      </View>
    );
  }
  const shown = steps.slice(0, 4);
  const stackStyle: ViewStyle & { '--bk': number } = { '--bk': Math.min(2, steps.length - 1) };
  return (
    <View className="steps" style={stackStyle}>
      {shown.map((s, d) => (
        <section
          key={s.id}
          className={['step', d === 0 ? 'front' : null, d > 2 ? 'deep' : null, deal ? 'deal' : null]
            .filter(Boolean)
            .join(' ')}
          data-d={d}
          aria-label={`Step ${d + 1} of ${steps.length}`}
          aria-hidden={d > 0 || undefined}
          inert={d > 0 || undefined}
          style={
            {
              '--d': d,
              animationDelay: `${DEAL_FROM_MS + (shown.length - 1 - d) * DEAL_GAP_MS}ms`,
            } as CSSProperties
          }
        >
          <View className="s-in">
            <Text render="p" className="s-t">
              {s.sentence.map((p, i) =>
                p.bold === true ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>,
              )}
            </Text>
            <View className="s-row">
              {s.id === 'dob' ? (
                <ClientPageBirthDateStep m={birthDate} label={s.action} todayRow={!desktop} />
              ) : (
                <GdButton
                  kind="primary"
                  label={s.action}
                  todayRow={!desktop}
                  shortcuts="Enter"
                  disabled={s.href === null}
                  onPress={() => {
                    if (s.href !== null) onGo(s.href);
                  }}
                />
              )}
            </View>
          </View>
        </section>
      ))}
    </View>
  );
};
