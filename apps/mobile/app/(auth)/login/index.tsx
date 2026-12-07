import { AuthStandalone } from '@gymos/app/features/auth/auth-standalone';

export default function LoginRoute() {
  return <AuthStandalone initial="signin" />;
}
