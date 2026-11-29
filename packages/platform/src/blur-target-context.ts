'use client';

import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react';
import type { View } from 'react-native';

type TargetNode = ComponentRef<typeof View>;

export type GlassTargetState = {
  /** The `BlurTargetView` the surfaces blur (Android). */
  target: RefObject<TargetNode | null>;
  /** True once a `GlassTarget` has mounted, so a surface never blurs an empty target. */
  ready: boolean;
  /** The callback ref `GlassTarget` puts on its view. */
  attach: (node: TargetNode | null) => void;
};

/** Shared by `GlassTarget` and every `GlassSurface` under one `GlassProvider`. Null outside it. */
export const GlassTargetContext = createContext<GlassTargetState | null>(null);

/** `GlassProvider`'s state: the target ref and whether a target is mounted. */
export const useGlassTargetState = (): GlassTargetState => {
  const target = useRef<TargetNode | null>(null);
  const [ready, setReady] = useState(false);
  const attach = useCallback((node: TargetNode | null) => {
    target.current = node;
    setReady(node !== null);
  }, []);
  return useMemo(() => ({ target, ready, attach }), [ready, attach]);
};
