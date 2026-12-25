import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: "This screen isn't on the roster" };

// Any address no coach route matches answers this group's 404, so it draws inside the shell, under the one
// navigation mounted above every signed-in route (inbox design.md 5.12). Static routes and the API rewrites win.
const Page = () => notFound();

export default Page;
