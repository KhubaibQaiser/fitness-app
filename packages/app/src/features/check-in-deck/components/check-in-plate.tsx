'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { checkInDate } from '../check-in-context';
import { diffRows } from '../check-in-outcomes';
import { RED_FLAG_PARAGRAPH } from '../check-in-verdict';
import type { CheckInModel } from '../use-check-in-screen';
import { CheckInPlateRow } from './check-in-plate-row';
import { CheckInWords } from './check-in-words';
import { useCheckInVerdictHeading } from './use-check-in-verdict-heading';

/**
 * The verdict plate (design 5.13 to 5.16, shared 9.47): the next-steps plate's milk glass with the instruction
 * as its title (focused when the verdict arrives), the reason, the red flags, the pace bars, the target rows,
 * Apply's draft and diff, and the action row.
 */
export const CheckInPlate = ({ m }: { m: CheckInModel }) => {
  const titleId = useId();
  const title = useCheckInVerdictHeading(m.titleRef);
  const view = m.view;
  const skipped = m.row?.status === 'SKIPPED' || view === null;
  return (
    <View render="section" aria-labelledby={titleId} className="vd">
      <h2 id={titleId} className="vt" tabIndex={-1} ref={title}>
        {skipped ? 'This check-in was skipped.' : <CheckInWords words={view.title} />}
      </h2>
      {skipped ? (
        <Text className="vr">
          No weight or adherence was recorded for the week of{' '}
          {m.row ? checkInDate(m.row.scheduledFor) : ''}.
        </Text>
      ) : null}
      {!skipped && view.flags.length > 0 ? (
        <View render="ul" className="flags">
          {view.flags.map((flag, i) => (
            <View render="li" key={i}>
              <Text className="ic">
                <GdIcon name="flag" use="headerPlus" color="currentColor" />
              </Text>
              {flag}
            </View>
          ))}
        </View>
      ) : null}
      {skipped
        ? null
        : view.body.map((words, i) => (
            <Text key={i} className="vr">
              <CheckInWords words={words} />
            </Text>
          ))}
      {!skipped && view.small !== null ? <Text className="vr small">{view.small}</Text> : null}
      {!skipped && view.redFlag ? <Text className="vr">{RED_FLAG_PARAGRAPH}</Text> : null}
      {!skipped && view.pace !== null ? (
        <View
          role="img"
          aria-label={`Planned ${view.pace.planned}, ${view.pace.actualName.toLowerCase()} ${view.pace.actual}`}
          className="pace2"
        >
          <Text aria-hidden>Planned</Text>
          <i className="pl" style={{ ['--w' as string]: 1 }} />
          <b aria-hidden>{view.pace.planned}</b>
          <Text aria-hidden>{view.pace.actualName}</Text>
          <i style={{ ['--w' as string]: view.pace.ratio }} />
          <b aria-hidden>{view.pace.actual}</b>
        </View>
      ) : null}
      {!skipped && view.targets !== null ? (
        <View render="ul" className="kv">
          {view.targets.map((r) => (
            <View render="li" key={r.name}>
              <Text className="k">{r.name}</Text>
              <Text className="v">
                {r.was === null ? null : <s>{r.was}</s>}
                {r.now}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {m.applied === null ? null : (
        <View className="fade-in">
          <Text className="vready">
            <b>Draft plan v{m.applied.plan.version} is ready.</b> It is not published.
          </Text>
          {m.applied.diff.length === 0 ? null : (
            <View render="ul" className="diff">
              {diffRows(m.applied.diff).map((r) => (
                <View render="li" key={`${r.what}${r.change}`}>
                  {r.what}
                  <b>{r.change}</b>
                  {r.days}
                </View>
              ))}
            </View>
          )}
        </View>
      )}
      {m.applyError === null ? null : (
        <Text role="alert" className="err">
          <Text className="ic">
            <GdIcon name="warn" use="kind" color="currentColor" />
          </Text>
          {m.applyError}
        </Text>
      )}
      <CheckInPlateRow m={m} />
    </View>
  );
};
