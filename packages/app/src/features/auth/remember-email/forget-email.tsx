'use client';

import { View } from 'tamagui';
import { AUTH } from '../auth-spec';
import { AuthLink } from '../components/auth-link';

const { end, top } = AUTH.forgetEmail;

export const ForgetEmail = ({ shown, onPress }: { shown: boolean; onPress: () => void }) => (
  <View
    className={`gd-auth-forget${shown ? ' on' : ''}`}
    style={{ position: 'absolute', end, top, zIndex: 1 }}
  >
    <AuthLink label="Not you?" spoken="Not you? Forget this email" onPress={onPress} />
  </View>
);
