import type { SignatureSurface as SignatureSurfaceType } from '@gymos/ui';

/** Web draws on the kit's own canvas, so it needs no surface. Phones: `signature-surface.native.tsx`. */
export const SignatureSurface: SignatureSurfaceType | null = null;
