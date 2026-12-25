import { View } from 'react-native';
import { AUTH } from '../auth-spec';
import type { HumanCheckController } from './use-human-check';

const { humanCheck: spec } = AUTH;

export const HumanCheckSlot = ({ check }: { check: HumanCheckController }) => (
  <View
    ref={check.slot}
    {...(check.shown === null ? {} : { role: 'group', 'aria-label': spec.label })}
    style={
      check.shown === null
        ? { position: 'absolute', start: 0, end: 0, height: 0, overflow: 'hidden' }
        : {
            ...spec[check.shown],
            marginVertical: spec.marginY,
            alignSelf: 'center',
            borderRadius: spec.radius,
            overflow: 'hidden',
          }
    }
  />
);
