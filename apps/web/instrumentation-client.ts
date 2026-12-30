import { validateWithoutEval } from '@gymos/app/lib/validate-without-eval';
import { startPostHog } from './lib/posthog-web/posthog-web';

validateWithoutEval();
startPostHog(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN);
