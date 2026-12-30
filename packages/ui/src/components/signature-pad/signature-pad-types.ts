import type { ComponentType, Ref } from 'react';
import type { TamaguiElement } from 'tamagui';

/**
 * A native drawing surface from packages/app: it reports the PNG and remounts empty when `key` changes.
 * It draws on the theme's `paper` (`bg.field`) in its `ink` (`fg.primary`), which the kit passes in.
 */
export type SignatureSurfaceProps = {
  onChange: (pngBase64: string | null) => void;
  paper: string;
  ink: string;
};
export type SignatureSurface = ComponentType<SignatureSurfaceProps>;

export type SignaturePadProps = {
  ref?: Ref<TamaguiElement> | undefined;
  onChange: (pngBase64: string | null) => void;
  error?: string | null;
  signedStatus?: string;
  /**
   * Phones draw on the app's surface (native imports stay out of packages/ui, F3 requirement 1). Web
   * draws on the kit's canvas and ignores it.
   */
  surface: SignatureSurface | null;
};
