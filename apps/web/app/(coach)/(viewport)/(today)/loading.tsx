// Today is drawn by this segment's layout, already on screen from the cache or in its own loading state, so its
// waiting shape draws nothing more. The file makes Next commit the navigation at once instead of holding the old
// screen (loading.js docs), and lets the dock's prefetch cover this route. Today sits in its own route group so no
// other route inherits it.
const Loading = () => null;

export default Loading;
