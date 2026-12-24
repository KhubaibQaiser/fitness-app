import { GlassDeckSky } from '@gymos/ui/glass-deck-sky';

export const BrandSplash = () => (
  <div className="brand-splash">
    <GlassDeckSky />
    <div className="brand-splash-column">
      <span className="brand-splash-scene" aria-hidden="true" />
      <p className="brand-splash-name">GymOS</p>
      <p className="brand-splash-role">Coach</p>
    </div>
  </div>
);
