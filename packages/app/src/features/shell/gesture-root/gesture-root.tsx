import type { ReactNode } from 'react';

// Web draws no Gesture Handler root: no web screen uses Gesture Handler, and importing it in Next
// throws during server render (it reads Metro's `__DEV__` and schedules an animation frame at load).
// The native root is in `gesture-root.native.tsx`.
export const GestureRoot = ({ children }: { children: ReactNode }) => <>{children}</>;
