'use client';

import { useLayoutEffect, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';

/**
 * Web: when this content unmounts (its `contentKey` changed), hands a deep copy of its DOM to `onLeave`. The
 * layout effect's cleanup runs before React removes the node, so the copy still has its content.
 */
export const useGdPanelLeave = (
  node: RefObject<ComponentRef<typeof View> | null>,
  contentKey: string,
  onLeave: (key: string, copy: Node) => void,
) => {
  useLayoutEffect(() => {
    const el = node.current as unknown;
    return () => {
      if (el instanceof HTMLElement) onLeave(contentKey, el.cloneNode(true));
    };
  }, [node, contentKey, onLeave]);
};
