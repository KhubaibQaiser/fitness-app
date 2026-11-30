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
  /**
   * The mounted `GlassTarget` view, in a fresh ref object per node: expo-blur resolves its target on
   * mount and compares `.current` on update, so a remount must hand it a new object. Null while no
   * target is mounted, and a surface never blurs an empty target.
   */
  target: RefObject<TargetNode | null> | null;
  /** The callback ref `GlassTarget` puts on its view. */
  attach: (node: TargetNode | null) => void;
};

/** Shared by `GlassTarget` and every `GlassSurface` under one `GlassProvider`. Null outside it. */
export const GlassTargetContext = createContext<GlassTargetState | null>(null);

/**
 * `GlassProvider`'s state. One provider holds one target: a second `GlassTarget` attaching while one
 * is mounted throws, so F6 nests a provider per scrolling area.
 */
export const useGlassTargetState = (): GlassTargetState => {
  const mounted = useRef<TargetNode | null>(null);
  const [node, setNode] = useState<TargetNode | null>(null);
  const attach = useCallback((next: TargetNode | null) => {
    if (next !== null && mounted.current !== null && mounted.current !== next)
      throw new Error(
        'GlassProvider holds one GlassTarget: nest a GlassProvider per scrolling area',
      );
    mounted.current = next;
    setNode(next);
  }, []);
  return useMemo(
    () => ({ target: node === null ? null : { current: node }, attach }),
    [node, attach],
  );
};
