'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdFormPanel } from '../../glass-deck/gd-form-panel';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { CheckInBar } from './check-in-bar';
import { CheckInFinished } from './check-in-finished';
import { CheckInFinishedSkeleton } from './check-in-finished-skeleton';
import { CheckInFormBody } from './check-in-form-body';
import { CheckInHead } from './check-in-head';
import { CheckInLeaveSheet } from './check-in-leave-sheet';
import { CheckInSky } from './check-in-sky';
import { CheckInSummary } from './check-in-summary';
import { CheckInWho } from './check-in-who';
import { useCheckInBarLeave } from './use-check-in-bar-leave';
import { useCheckInScreen } from './use-check-in-screen';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

/**
 * Glass Deck check-in (docs/revamp/design/check-in/design.md), web: the veiled sky, one column that scrolls with
 * the head, the who line, the offline pill and the deck (the last check-in, the form pane that becomes the
 * verdict in place, the action bar), the leave sheet, and the live and alert regions. The navigation is the
 * shell's; the phone dock steps away while the form is open.
 */
export const CheckInScreen = ({
  clientId,
  checkInId = null,
}: {
  clientId: string;
  checkInId?: string | null;
}) => {
  const m = useCheckInScreen({ clientId, checkInId });
  const titleId = useId();
  const leavingBar = useCheckInBarLeave(m.formOpen);
  const loading = m.mode === 'loading';
  const failed = m.mode === 'failed';
  const finished = m.mode === 'done';
  const key = finished ? `done-${m.row?.id ?? ''}` : m.mode === 'edit' ? 'edit' : 'form';
  return (
    <CheckInSky reduced={m.reduced}>
      {m.mounted ? (
        <View className="app">
          <View render="main" aria-labelledby={titleId} className="col">
            <GdScreenScroll ref={m.scrollRef} wide foot={m.formOpen ? 'bar' : 'dock'}>
              <View className="hdr">
                <CheckInHead m={m} titleId={titleId} />
                <CheckInWho m={m} />
              </View>
              <View role="status" className={m.offline && !failed ? 'offl on' : 'offl'}>
                <View>
                  <View className="offl-in">
                    <GdOfflinePill
                      words={
                        loading
                          ? "Offline. The check-in loads when you're back online."
                          : finished
                            ? 'Offline. This check-in may be out of date.'
                            : 'Offline. Fill it in now; the verdict needs a connection.'
                      }
                    />
                  </View>
                </View>
              </View>
              {failed ? null : (
                <View className={loading ? 'deck loading' : 'deck rise'} aria-busy={loading}>
                  <CheckInSummary m={m} />
                  <View className="lc">
                    <View className="main">
                      <GdFormPanel
                        contentKey={key}
                        direction={m.direction}
                        labelledBy={titleId}
                        ready={!loading}
                      >
                        {loading && checkInId !== null ? <CheckInFinishedSkeleton /> : null}
                        {(loading && checkInId === null) ||
                        m.mode === 'form' ||
                        m.mode === 'edit' ? (
                          <CheckInFormBody m={m} />
                        ) : null}
                        {finished ? <CheckInFinished m={m} /> : null}
                      </GdFormPanel>
                    </View>
                    {m.formOpen || leavingBar ? <CheckInBar m={m} leaving={!m.formOpen} /> : null}
                  </View>
                </View>
              )}
            </GdScreenScroll>
          </View>
        </View>
      ) : null}
      {m.mounted && failed ? (
        <View role="alert" className="page-note" style={m.noteBox} ref={m.againBox as never}>
          <GdEmptyNote
            icon="alert"
            title="Could not load this check-in"
            line="Check your connection, then try again."
            action={{ label: 'Try again', onPress: m.retry }}
          />
        </View>
      ) : null}
      <CheckInLeaveSheet m={m} />
      <View aria-live="polite" style={HIDDEN}>
        <Text>{m.say}</Text>
      </View>
      <View role="alert" style={HIDDEN}>
        <Text>{m.alert}</Text>
      </View>
    </CheckInSky>
  );
};
