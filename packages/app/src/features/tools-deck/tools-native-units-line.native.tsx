import { Text } from 'react-native';
import type { UnitPrefs } from '@gymos/core/units';
import { Link } from '../../lib/link';
import type { ToolsNativeLook } from './use-tools-native-look.native';

/**
 * Native: "Units: kg and cm. Change them in Account." (Tools 5.5): 400 12/16 `ink-2`, 8 above; "Account" a 650
 * underlined link in `ink` that opens Account. A link inside a line of text takes no touch slop on native, so
 * its touch area is the word's line, not web's 44. Web: `tools-units-line.tsx`.
 */
export const ToolsNativeUnitsLine = ({
  look,
  units,
}: {
  look: ToolsNativeLook;
  units: UnitPrefs;
}) => (
  <Text style={look.helper}>
    Units: {units.weight} and {units.height === 'cm' ? 'cm' : 'ft, in'}. Change them in{' '}
    <Link href="/settings">
      <Text role="link" suppressHighlighting style={look.link}>
        Account
      </Text>
    </Link>
    .
  </Text>
);
