'use client';

import type { ComponentRef, ReactNode, RefObject } from 'react';
import { View } from 'react-native';
import { GD_FORM } from '@gymos/ui';
import { useGdPanelLeave } from '../use-gd-panel-leave';

/**
 * Web: what the panel holds, keyed by `contentKey` so a new key mounts a new one (9.10). `arrive` is the element
 * the exchange moves in; `content` is the one the resize observes and the leaving copy is taken from.
 */
export const GdPanelContent = ({
  contentKey,
  arrive,
  content,
  onLeave,
  children,
}: {
  contentKey: string;
  arrive: RefObject<ComponentRef<typeof View> | null>;
  content: RefObject<ComponentRef<typeof View> | null>;
  onLeave: (key: string, copy: Node) => void;
  children: ReactNode;
}) => {
  useGdPanelLeave(content, contentKey, onLeave);
  return (
    <View ref={arrive}>
      <View ref={content} style={{ gap: GD_FORM.panel.gap, minWidth: 0 }}>
        {children}
      </View>
    </View>
  );
};
