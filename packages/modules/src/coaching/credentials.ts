import type { ClientIntake } from '@gymos/core';

/** Soft check used by the client hub (incomplete onboarding banner). */
export const clientHasSignedIntake = (intake: ClientIntake | null): boolean =>
  typeof intake?.signedAt === 'string' &&
  intake.signedAt.length > 0 &&
  typeof intake.signaturePngBase64 === 'string' &&
  intake.signaturePngBase64.length > 0;
