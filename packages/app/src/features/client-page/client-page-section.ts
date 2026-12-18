/** The client page's sections on web (design 5.3, O402): Overview, Progress, Plan. Native keeps the hub's tabs until PR D. */
export const CLIENT_PAGE_SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'progress', label: 'Progress' },
  { id: 'plan', label: 'Plan' },
] as const;

export type ClientPageSection = (typeof CLIENT_PAGE_SECTIONS)[number]['id'];

/** Each section's path segment; Overview has none, Plan keeps `/meal-plan` (open point 9). */
const SEGMENT: Record<ClientPageSection, string | null> = {
  overview: null,
  progress: 'progress',
  plan: 'meal-plan',
};

export const clientPageSectionPath = (clientId: string, id: ClientPageSection): string => {
  const segment = SEGMENT[id];
  return segment === null ? `/clients/${clientId}` : `/clients/${clientId}/${segment}`;
};

/**
 * The open client and its section of a client page address (`/clients/{id}`, `/progress`, `/meal-plan`), or null
 * for any other address (`/clients/new` and the editor flows included).
 */
export const clientPageAddress = (
  pathname: string,
): { id: string; section: ClientPageSection } | null => {
  const m = /^\/clients\/([^/]+)(?:\/(progress|meal-plan))?$/.exec(pathname);
  if (m?.[1] === undefined || m[1] === 'new') return null;
  return {
    id: m[1],
    section: m[2] === 'progress' ? 'progress' : m[2] === undefined ? 'overview' : 'plan',
  };
};

export type Regions = { step: boolean; fig: boolean };

/** Which regions a section shows (design 3.2's table): the steps and the figure are Overview's alone (v2, 7.5). */
export const sectionRegions = (id: ClientPageSection): Regions => ({
  step: id === 'overview',
  fig: id === 'overview',
});
