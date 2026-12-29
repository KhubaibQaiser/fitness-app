import { DateTime } from 'luxon';
import type { schema as s } from '@gymos/db';

export const safetyGateReasons = (
  client: typeof s.clients.$inferSelect,
  restrictions: readonly { type: string }[],
): string[] => {
  const reasons: string[] = [];
  if (client.dob !== null) {
    const age = DateTime.utc().diff(DateTime.fromISO(client.dob), 'years').years;
    if (age < 16) reasons.push('UNDER_16');
  }
  if (client.medicalFlags?.pregnant === true) reasons.push('PREGNANCY');
  if (restrictions.some((r) => r.type === 'MEDICAL')) reasons.push('MEDICAL_RESTRICTION');
  return reasons;
};
