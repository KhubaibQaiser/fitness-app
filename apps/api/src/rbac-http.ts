import { can, MATRIX, type Action, type ResourceRef } from '@gymos/core/rbac';
import { type Db } from '@gymos/db';
import { getClientOrgId, resolveClientScope, type ClientScope } from '@gymos/modules/coaching';
import { type Principal } from '@gymos/modules/identity';
import { type AppContext } from './http';
import { ProblemError } from './problems';

export const requireCoachId = (principal: Principal): string => {
  if (principal.coachId === null) {
    throw new ProblemError(403, 'COACH_REQUIRED', 'This action requires a coach account');
  }
  return principal.coachId;
};

/** Narrow principal for coaching mutations that require a coach profile. */
export const asCoach = (principal: Principal): Principal & { coachId: string } => ({
  ...principal,
  coachId: requireCoachId(principal),
});

/** One answer for a missing and a forbidden resource, so a response never tells them apart. */
export const notFound = (): ProblemError =>
  new ProblemError(404, 'NOT_FOUND', 'Resource not found');

/** RBAC check — denies read as 404 to avoid existence leaks. */
export const authorize = (c: AppContext, action: Action, resource: ResourceRef = {}): void => {
  if (!can(c.get('principal').actor, action, resource)) throw notFound();
};

export const authorizeList = (c: AppContext, action: Action): void => {
  if (!c.get('principal').actor.roles.some((role) => MATRIX[role][action] !== undefined)) {
    throw notFound();
  }
};

export const allClientsScope = (principal: Principal): ClientScope => {
  const scope = resolveClientScope(principal, 'all');
  if (!scope.ok) throw new Error(`client scope refused: ${scope.error.code}`);
  return scope.value;
};

export const authorizeCreateClient = (c: AppContext): void => {
  const { orgId, outletId } = c.get('principal');
  authorize(c, 'client.create', { orgId, outletId });
};

/** Checks `action` on a client, with the organization read from the stored client row. */
export const authorizeClient = async (
  db: Db,
  c: AppContext,
  action: Action,
  clientId: string,
): Promise<void> => {
  const orgId = await getClientOrgId(db, clientId);
  if (orgId === null) throw notFound();
  authorize(c, action, { clientId, orgId });
};
