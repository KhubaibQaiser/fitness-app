// The Progress page is drawn by the Clients layout's deck, already on screen in its own loading state (the page's
// skeleton with Progress's blocks, `ClientPageSkeleton`) while the route commits, so its waiting shape draws nothing
// more. The file exists so Next commits the navigation at once instead of holding the old screen (loading.js docs;
// ADR-0028, W4).
const Loading = () => null;

export default Loading;
