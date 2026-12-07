import type { ReactNode } from 'react';

// The auth screen is drawn above the routes by the root layout's `AuthLayer`, where it also outlives the
// change of route into Today; the three public routes draw nothing of their own.
const PublicLayout = ({ children }: { children: ReactNode }) => children;

export default PublicLayout;
