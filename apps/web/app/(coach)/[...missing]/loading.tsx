// Draws nothing. The page's `notFound()` throws while the server renders; without a boundary of its own here it
// would reach the shell's `coach-shell-frame` boundary (`ShellPatternRoot`), and the static HTML would lose the
// frame and `<main>`. With this one it stops at the page, so the frame is served and the coach 404 draws inside it
// once the browser renders it (ADR-0028 W4-shell fix, PR 500 review B4).
const Loading = () => null;

export default Loading;
