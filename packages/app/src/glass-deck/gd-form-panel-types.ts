import type { ComponentRef, ReactNode, Ref } from 'react';
import type { View } from 'react-native';

export type GdFormPanelProps = {
  /**
   * Names what the panel holds. When it changes (one form to another, the same panel) the old content
   * leaves and the new arrives (9.10). A change in what the same content shows only resizes the panel.
   */
  contentKey: string;
  /** Which way the exchange goes: 1 moves forward (the old slides left), -1 back. */
  direction?: 1 | -1;
  /** The id of the screen's heading, which labels the panel. */
  labelledBy: string;
  /** False until the screen is ready: nothing animates before. */
  ready?: boolean;
  /** For the screen to focus the panel by script (`tabindex="-1"`); on touch it takes focus so the keyboard waits. */
  panelRef?: Ref<ComponentRef<typeof View>>;
  children: ReactNode;
};
