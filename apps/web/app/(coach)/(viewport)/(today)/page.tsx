import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Today' };

// The screen is drawn by this segment's layout (shared design.md 9.57); the page has nothing to wait for. Today's
// answer is fetched in the browser (`useToday`), so no visit waits for the API on the server.
const Page = () => null;

export default Page;
