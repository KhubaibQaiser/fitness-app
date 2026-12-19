import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GdField } from '@gymos/app/glass-deck/gd-field';
import { GdScreenScroll } from '@gymos/app/glass-deck/gd-screen-scroll';
import { GdWellSection } from '@gymos/app/glass-deck/gd-well-section';
import { GlassDeckSky, useGdColors } from '@gymos/ui';

// Dev only (`exp://<host>/--/dev/parts`, no sign-in): each shared native Glass Deck part on the sky before a
// screen uses it (N1: the scroller and the well). A release build goes to `/`.
export default function DevPartsPage() {
  const c = useGdColors();
  const [weight, setWeight] = useState('');
  if (process.env.NODE_ENV === 'production') return <Redirect href="/" />;
  return (
    <View style={styles.fill}>
      <GlassDeckSky />
      <SafeAreaView edges={['top']} style={styles.column}>
        <GdScreenScroll keyboardShouldPersistTaps="handled" contentContainerStyle={styles.gap}>
          <GdWellSection icon="target" title="Weight" required>
            <GdField id="dev-weight" label="Weight" value={weight} onChangeText={setWeight} />
          </GdWellSection>
          {ROWS.map((row) => (
            <GdWellSection key={row} icon="note" title={row}>
              <Text style={{ color: c.ink2 }}>The last row ends clear of the dock.</Text>
            </GdWellSection>
          ))}
        </GdScreenScroll>
      </SafeAreaView>
    </View>
  );
}

const ROWS = Array.from({ length: 8 }, (_, i) => `Row ${i + 1}`);
const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, paddingHorizontal: 16 },
  gap: { gap: 12 },
});
