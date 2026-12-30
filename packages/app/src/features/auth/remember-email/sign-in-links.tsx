'use client';

import { View } from 'react-native';
import { AUTH } from '../auth-spec';
import { AuthLink } from '../components/auth-link';
import { RememberCheck } from './remember-check';
import type { SignInLinksProps } from './sign-in-links-props';

const { marginY, marginStart, marginEnd } = AUTH.rememberRow;

export const SignInLinks = ({ remember, onRemember, onForgot }: SignInLinksProps) => (
  <View
    style={{
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginVertical: marginY,
      marginStart,
      marginEnd,
    }}
  >
    <RememberCheck checked={remember} onChange={onRemember} />
    <AuthLink label="Forgot password?" onPress={onForgot} />
  </View>
);
