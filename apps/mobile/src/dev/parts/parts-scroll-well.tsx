import { useState } from 'react';
import { Text } from 'react-native';
import { GdField } from '@gymos/app/glass-deck/gd-field/gd-field';
import { GdWellSection } from '@gymos/app/glass-deck/gd-well-section/gd-well-section';
import { useGdColors } from '@gymos/ui';

const ROWS = Array.from({ length: 8 }, (_, i) => `Row ${i + 1}`);

/** Dev only (N1): wells in the scroller, a field at the end to raise the keyboard. */
export const PartsScrollWell = () => {
  const c = useGdColors();
  const [weight, setWeight] = useState('');
  return (
    <>
      {ROWS.map((row) => (
        <GdWellSection key={row} icon="note" title={row}>
          <Text style={{ color: c.ink2 }}>A well, its heading in ink-2.</Text>
        </GdWellSection>
      ))}
      <GdWellSection icon="target" title="Weight" required>
        <GdField id="dev-weight" label="Weight" value={weight} onChangeText={setWeight} />
      </GdWellSection>
    </>
  );
};
