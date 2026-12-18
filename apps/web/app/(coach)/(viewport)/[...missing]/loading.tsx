// The 404's boundary under Cache Components: `notFound()` runs while the build prerenders this route, so the
// response is the prerendered shell (frame, `main`, head script) with HTTP 404 (ADR-0028 O365, O368; Next
// `loading.md`, "Status codes"). The 404 screen replaces it at once, so it draws nothing.
const Loading = () => null;

export default Loading;
