import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Reset your password' };

// The auth screen is drawn by the layout, which stays mounted across the three public routes.
const Page = () => null;
export default Page;
