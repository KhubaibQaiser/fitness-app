import { count, desc, eq } from 'drizzle-orm';
import { schema as s, type DbOrTx } from '@gymos/db';

type Plan = typeof s.mealPlans.$inferSelect;

export const writeDraft = async (
  tx: DbOrTx,
  principal: { coachId: string; outletId: string },
  clientId: string,
  values: Pick<Plan, 'targets' | 'generationId' | 'mealCount'>,
  titleOver: (current: string | null) => string | null,
): Promise<{ plan: Plan; replaced: Plan | null }> => {
  const [latest] = await tx
    .select()
    .from(s.mealPlans)
    .where(eq(s.mealPlans.clientId, clientId))
    .orderBy(desc(s.mealPlans.version))
    .limit(1)
    .for('update');
  const [latestItems] =
    latest?.status === 'DRAFT'
      ? await tx
          .select({ n: count() })
          .from(s.mealPlanItems)
          .where(eq(s.mealPlanItems.planId, latest.id))
      : [];
  const replaced = latest !== undefined && latestItems?.n === 0 ? latest : null;
  const [plan] = replaced
    ? await tx
        .update(s.mealPlans)
        .set({ ...values, title: titleOver(replaced.title) })
        .where(eq(s.mealPlans.id, replaced.id))
        .returning()
    : await tx
        .insert(s.mealPlans)
        .values({
          clientId,
          coachId: principal.coachId,
          outletId: principal.outletId,
          version: (latest?.version ?? 0) + 1,
          status: 'DRAFT',
          title: titleOver(null),
          ...values,
        })
        .returning();
  if (!plan) throw new Error('plan write failed');
  return { plan, replaced };
};
