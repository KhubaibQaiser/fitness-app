'use client';

import { useRouter } from 'solito/navigation';

/** Native: Solito's router as it is; the stack draws its own transitions. Web: `use-app-router.ts`. */
export const useAppRouter = () => useRouter();
