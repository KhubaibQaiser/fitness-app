import { AuthStandalone } from '@gymos/app/features/auth/auth-standalone';

export default function SignupRoute() {
  return <AuthStandalone initial="signup" />;
}
