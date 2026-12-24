import { useState } from 'react';
import type { UnitPrefs } from '@gymos/core/units';

export const useUnitsChange = (
  units: UnitPrefs | null,
  onChange: (from: UnitPrefs, to: UnitPrefs) => void,
) => {
  const [shown, setShown] = useState(units);
  if (units === null) return;
  const isSame =
    shown?.weight === units.weight &&
    shown.height === units.height &&
    shown.length === units.length;
  if (isSame) return;
  setShown(units);
  if (shown !== null) onChange(shown, units);
};
