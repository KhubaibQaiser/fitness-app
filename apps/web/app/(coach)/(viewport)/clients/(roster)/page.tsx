import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Clients' };

// The Glass Deck roster (S03) is drawn by this segment's layout, so it stays mounted while a client's page opens
// beside it on desktop (client page design.md 3.2). It reads its pages by position on the client.
const Page = () => null;

export default Page;
