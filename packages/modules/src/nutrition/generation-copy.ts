import { sql } from 'drizzle-orm';
import { schema as s } from '@gymos/db';

export const copiedFromPlanId = sql<
  string | null
>`${s.planGenerations.config}->>'copiedFromPlanId'`;
