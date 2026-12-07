import { AuthStandalone } from '@gymos/app/features/auth/auth-standalone';

export default function ForgotPasswordRoute() {
  return <AuthStandalone initial="forgot" />;
}
