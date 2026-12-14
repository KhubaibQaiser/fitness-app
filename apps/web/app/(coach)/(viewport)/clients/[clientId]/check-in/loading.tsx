// The page reads its `[clientId]` from the URL, which the static shell can't know, so the route's boundary is here
// and the frame around it stays in the static HTML (ADR-0028 W4-shell v2: no boundary around a layout's children).
// It draws nothing until the route's skeleton task lands.
const Loading = () => null;

export default Loading;
