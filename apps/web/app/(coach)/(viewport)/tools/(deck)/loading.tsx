// Draws nothing: the layout is already on screen from the cache or in its own loading state. The file makes Next
// commit the navigation at once and lets the dock's prefetch cover the route (shared design.md 9.57).
const Loading = () => null;

export default Loading;
