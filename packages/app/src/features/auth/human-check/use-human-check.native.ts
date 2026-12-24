import { useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import type { AuthView } from '../auth-copy';
import type { HumanCheckBox, HumanCheckController } from './use-human-check';

const ask: HumanCheckController['ask'] = () => Promise.resolve(undefined);

export const useHumanCheck = (
  _view: AuthView,
  _onBox: (box: HumanCheckBox) => void,
): HumanCheckController => ({
  slot: useRef<ComponentRef<typeof View>>(null),
  shown: null,
  ask,
});
