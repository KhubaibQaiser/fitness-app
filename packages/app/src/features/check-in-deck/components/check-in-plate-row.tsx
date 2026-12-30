'use client';

import { View } from 'tamagui';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import { useRoutePrefetch } from '../../shell/use-route-prefetch';
import type { CheckInModel } from '../use-check-in-screen';

/** `href`: the route a button moves to, prefetched while it shows (O400). */
type Act = { label: string; onPress: () => void; href?: string };

/** Which buttons the row holds (design 5.14, 5.14.2, 5.16): one solid primary, at most one quiet button. */
const pick = (
  m: CheckInModel,
): { primary: Act & { end?: 'check'; hold?: string }; quiet?: Act } => {
  const view = m.view;
  const done = { label: 'Done', onPress: m.leaveDone };
  if (m.row?.status === 'SKIPPED' || view === null)
    return { primary: { label: `Back to ${m.first}`, onPress: m.leaveDone } };
  if (m.applied !== null)
    return {
      primary: {
        label: `Open draft v${m.applied.plan.version}`,
        onPress: m.openDraft,
        href: m.draftHref,
      },
      quiet: done,
    };
  if (view.action === 'apply' && m.around.latest && m.plan !== null) {
    const hold = `Apply and draft plan v${m.plan.nextVersion}`;
    return {
      primary: {
        label: m.applyError === null ? hold : 'Try again',
        onPress: m.runApply,
        hold,
      },
      quiet: { label: 'Keep current plan', onPress: m.leaveDone },
    };
  }
  const vitals = { label: 'Log vitals', onPress: m.logVitals, href: m.vitalsHref };
  if (m.fromToday && m.nextClient !== null)
    return {
      primary: { label: `Next: ${m.nextClient.clientName}`, onPress: m.nextBatch },
      quiet: view.action === 'vitals' ? vitals : done,
    };
  if (view.action === 'vitals') return { primary: vitals, quiet: done };
  return { primary: { ...done, end: 'check' } };
};

/** The plate's action row: the phone's 46 px buttons, the desktop's 56. */
export const CheckInPlateRow = ({ m }: { m: CheckInModel }) => {
  const { primary, quiet } = pick(m);
  // The route a button goes to is ready at the press, so the move's frame transition starts at once (O400).
  useRoutePrefetch(primary.href ?? null);
  useRoutePrefetch(quiet?.href ?? null);
  const phone = !m.desktop;
  const box = { height: phone ? 46 : 56, radius: phone ? 14 : 16 };
  return (
    <View className="s-row">
      <View className="go">
        <GdButton
          kind="primary"
          todayRow={phone}
          label={primary.label}
          onPress={primary.onPress}
          {...(primary.end === undefined ? {} : { end: primary.end })}
          {...(primary.hold === undefined
            ? {}
            : { form: { phase: m.applyPhase, waitingLabel: 'Re-solving plan…' }, box })}
        />
        {primary.hold === undefined ? null : (
          <View className="hold" aria-hidden>
            <GdButton
              kind="primary"
              todayRow={phone}
              label={primary.hold}
              onPress={() => undefined}
              disabled
              box={box}
            />
          </View>
        )}
      </View>
      {quiet === undefined ? null : (
        <View className="qb">
          <GdButton kind="cancel" todayRow={phone} label={quiet.label} onPress={quiet.onPress} />
        </View>
      )}
    </View>
  );
};
