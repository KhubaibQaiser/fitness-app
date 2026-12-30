'use client';

import { View, type ViewStyle } from 'react-native';
import { cssBezier, GD_BEZIER } from '@gymos/ui';
import { HANDOFF } from '../../handoff/handoff-spec';
import { useAuthHandoffCover } from '../use-auth-handoff-cover';

const FILL = { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 } as const;
const LEAVE: ViewStyle & { transition: string } = {
  transition: `opacity ${HANDOFF.face.ms}ms ${cssBezier(GD_BEZIER.scriptOut)}`,
};

/**
 * What the panel wears while it becomes Today's first card (auth design.md 7.9, O200): the card's own face,
 * arriving from 120 ms; before Today has its data, the card's skeleton, which gives way to the face if the
 * data comes in time.
 */
export const AuthHandoffCover = () => {
  const c = useAuthHandoffCover();
  return (
    <>
      {c.skeleton === null ? null : (
        <View ref={c.arrive} style={[FILL, LEAVE, { opacity: c.card === null ? 1 : 0 }]}>
          {c.skeleton}
        </View>
      )}
      {c.card === null ? null : (
        <View ref={c.arrive} style={FILL}>
          {c.card}
        </View>
      )}
    </>
  );
};
