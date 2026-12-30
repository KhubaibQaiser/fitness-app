'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdIconButton } from '../../../glass-deck/gd-icon-button';
import { checkInDate } from '../check-in-context';
import type { CheckInModel } from '../use-check-in-screen';
import { CheckInGlyph } from './check-in-glyph';

const noop = () => undefined;

/**
 * The head (design 5.1): on the phone the round back button, then the title; on the finished check-in the
 * "Other check-ins" pair. On desktop the way back is the pill on the who line, so the title starts the row.
 */
export const CheckInHead = ({ m, titleId }: { m: CheckInModel; titleId: string }) => {
  const finished = m.mode === 'done';
  const earlier = m.around.earlier;
  const later = m.around.later;
  return (
    <View className="head">
      <View className={m.saving ? 'hb bk1 off' : 'hb bk1'}>
        <GdIconButton
          name={`Back to ${m.name}`}
          seat={44}
          disabled={m.saving}
          onPress={m.leaveDone}
        >
          <GdIcon name="leftArrow" color="currentColor" />
        </GdIconButton>
      </View>
      <Text render="h1" id={titleId} className="h1" tabIndex={-1} ref={m.headRef as never}>
        Check-in
      </Text>
      {finished ? (
        <View role="group" aria-label="Other check-ins" className="pn">
          <View className={earlier === null || m.applying ? 'hb off' : 'hb'}>
            <GdIconButton
              name={
                earlier === null
                  ? 'No earlier check-in'
                  : `Earlier check-in, ${checkInDate(earlier.scheduledFor)}`
              }
              seat={44}
              disabled={m.applying}
              onPress={m.earlier ?? noop}
            >
              <CheckInGlyph name="prev" />
            </GdIconButton>
          </View>
          <View className={later === null || m.applying ? 'hb off' : 'hb'}>
            <GdIconButton
              name={
                later === null
                  ? 'No later check-in'
                  : `Later check-in, ${checkInDate(later.scheduledFor)}`
              }
              seat={44}
              disabled={m.applying}
              onPress={m.later ?? noop}
            >
              <CheckInGlyph name="next" />
            </GdIconButton>
          </View>
        </View>
      ) : null}
    </View>
  );
};
