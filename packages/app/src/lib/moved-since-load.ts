export const movedSinceLoad = (): boolean => {
  const [load] = performance.getEntriesByType('navigation');
  return load !== undefined && new URL(load.name).pathname !== window.location.pathname;
};
