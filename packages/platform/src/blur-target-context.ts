import { createContext, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';

/** Android: the `BlurTargetView` a glass surface blurs. Null outside a `GlassTarget`. */
export const GlassTargetContext = createContext<RefObject<ComponentRef<typeof View> | null> | null>(
  null,
);
