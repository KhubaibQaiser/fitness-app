'use client';

import { usePathname } from '@gymos/platform';
import { useBell } from './use-bell';

/** The native bell reads the coach layout's route, so opening the inbox clears it (O72). */
export const useNativeBell = () => useBell(usePathname() ?? '/');
