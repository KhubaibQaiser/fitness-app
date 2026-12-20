import { useGlassAccessibility } from '@gymos/platform';
import { glassDeckLook } from '@gymos/ui';

/** Native: the look a flat icon button's far glass shows now (high contrast, Reduce Transparency, else glass), as Clients' plate reads it. */
export const useGdIconButtonLook = () =>
  glassDeckLook({ ...useGlassAccessibility(), blurUnavailable: false });
