'use client';

import { Text } from 'tamagui';
import type { UnitPrefs } from '@gymos/core/units';
import { Link } from '../../../lib/link';

/** "Units: kg and cm. Change them in Account." (Tools 5.5), "Account" an inline link with a 44 px touch area. */
export const ToolsUnitsLine = ({ units }: { units: UnitPrefs }) => (
  <Text render="p" className="units">
    Units: {units.weight} and {units.height === 'cm' ? 'cm' : 'ft, in'}. Change them in{' '}
    <Link href="/settings">
      <span className="lnk">Account</span>
    </Link>
    .
  </Text>
);
