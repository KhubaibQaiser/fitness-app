// The roster is drawn by this segment's layout (`ClientsDeck`), already on screen in its own loading state (rows
// waiting, counts held) while the page's server render finishes, so its waiting shape draws nothing more. The file
// exists so Next commits the navigation at once instead of holding the old screen (loading.js docs). The roster
// sits in its own route group so no client page or other nested route inherits it.
const Loading = () => null;

export default Loading;
