'use client';

import { useLayoutEffect, type RefObject } from 'react';

/**
 * Web: when this content unmounts (its `contentKey` changed), hands a deep copy of its DOM to `onLeave`. The
 * layout effect's cleanup runs before React removes the node, so the copy still has its content.
 */
export const useGdPanelLeave = (
  node: RefObject<unknown>,
  contentKey: string,
  onLeave: (key: string, copy: Node) => void,
) => {
  useLayoutEffect(
    function clonePanelContentOnRemoval() {
      const el = node.current;
      return () => {
        if (el instanceof HTMLElement) onLeave(contentKey, el.cloneNode(true));
      };
    },
    [node, contentKey, onLeave],
  );
};
