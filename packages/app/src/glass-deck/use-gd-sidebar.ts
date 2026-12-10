'use client';

import { useWindowDimensions } from 'react-native';
import { GD_COMPACT_MIN_PX } from '@gymos/ui';

/** Web: from 1024 px wide the navigation is the sidebar (9.33); the switch follows the width only. Native: `.native.ts`. */
export const useGdSidebar = (): boolean => useWindowDimensions().width >= GD_COMPACT_MIN_PX;
