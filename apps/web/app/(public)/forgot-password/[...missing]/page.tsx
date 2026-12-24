import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: "This screen isn't on the roster" };

// An unknown address under a public auth page: the public 404 (root `not-found.tsx`), with no coach shell and no
// session check, so a signed-out visitor is not sent to /login. The head script treats these prefixes as public.
const Page = () => notFound();

export default Page;
