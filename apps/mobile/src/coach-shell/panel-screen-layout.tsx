import type { ReactNode } from 'react';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { CanvasPanel } from './canvas-panel';

/**
 * The `screenLayout` of a stack whose screens are not rebuilt yet: each screen reads its own URL (`ScreenPath`)
 * and stands on its own canvas panel, so the panel follows that screen, not the focused one (F6 N7, O409).
 */
export const PanelScreenLayout = ({
  route,
  children,
}: {
  route: { name: string; params?: object | undefined };
  children: ReactNode;
}) => (
  <ScreenPath route={route}>
    <CanvasPanel>{children}</CanvasPanel>
  </ScreenPath>
);
