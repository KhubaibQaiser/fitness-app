import { View } from 'react-native';
import { AUTH } from '../auth-spec';
import { AuthLink } from '../components/auth-link';
import type { SignInLinksProps } from './sign-in-links-props';

export const SignInLinks = ({ onForgot }: SignInLinksProps) => (
  <View
    style={{
      alignItems: 'flex-end',
      marginVertical: AUTH.forgotRow.marginY,
      marginHorizontal: AUTH.forgotRow.marginX,
    }}
  >
    <AuthLink label="Forgot password?" onPress={onForgot} />
  </View>
);
