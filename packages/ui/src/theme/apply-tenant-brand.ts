import { updateTheme } from 'tamagui';
import { type BrandTheme } from '../tokens/brand-theme';
import { tenantThemeKeys } from './tenant-brand';

/**
 * Native: puts the brand on the compiled themes and their glass sub-themes, with Tamagui's runtime theme API.
 * Only a Tamagui provider mounted afterwards reads it (a live update doesn't re-render), so the caller mounts
 * or remounts its provider keyed by the returned colour.
 */
export const applyTenantBrand = (brand: BrandTheme): string => {
  for (const mode of ['light', 'dark'] as const) {
    const theme = tenantThemeKeys(brand, mode);
    updateTheme({ name: mode, theme });
    updateTheme({ name: `${mode}_glass`, theme });
  }
  return brand.brand;
};
