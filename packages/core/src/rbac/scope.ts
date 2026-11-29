/**
 * Scope levels, narrowest match wins nothing — each grant names the level it
 * operates at and the resource must fall inside the actor's scope set.
 *
 * - org: anywhere in the actor's organization
 * - outlet: resources belonging to one of the actor's outlets (or, org-wide, the actor's organization)
 * - assigned: clients currently assigned to the actor (coach)
 * - self: resources owned by the actor's own user
 */
export type ScopeLevel = 'org' | 'outlet' | 'assigned' | 'self';

export type ScopeSet = {
  readonly userId: string;
  /** The organization the actor acts in; org-wide grants reach only resources inside it. */
  readonly orgId: string;
  readonly orgWide: boolean;
  readonly outletIds: readonly string[];
  readonly assignedClientIds: readonly string[];
};

export type ResourceRef = {
  /** The resource's organization, taken from its stored row. Absent denies org-wide grants. */
  readonly orgId?: string;
  readonly outletId?: string;
  readonly clientId?: string;
  readonly ownerUserId?: string;
};

const orgWideHere = (scope: ScopeSet, resource: ResourceRef): boolean =>
  scope.orgWide && resource.orgId === scope.orgId;

export const scopeAllows = (level: ScopeLevel, scope: ScopeSet, resource: ResourceRef): boolean => {
  switch (level) {
    case 'org':
      return orgWideHere(scope, resource);
    case 'outlet':
      return (
        orgWideHere(scope, resource) ||
        (resource.outletId !== undefined && scope.outletIds.includes(resource.outletId))
      );
    case 'assigned':
      return resource.clientId !== undefined && scope.assignedClientIds.includes(resource.clientId);
    case 'self':
      return resource.ownerUserId !== undefined && resource.ownerUserId === scope.userId;
  }
};
