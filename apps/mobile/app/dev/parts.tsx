import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TOOLS_GUIDE_STEPS } from '@gymos/app/features/tools-deck/use-tools-guides';
import { GdAccordion } from '@gymos/app/glass-deck/gd-accordion/gd-accordion';
import { GdField } from '@gymos/app/glass-deck/gd-field';
import { GdScreenScroll } from '@gymos/app/glass-deck/gd-screen-scroll';
import { GdWellSection } from '@gymos/app/glass-deck/gd-well-section';
import { GlassDeckSky } from '@gymos/ui';

// Dev only (`exp://<host>/--/dev/parts`, no sign-in): each shared native Glass Deck part on the sky before a
// screen uses it (N1 the scroller and the well, N2 the accordion). A release build goes to `/`.
export default function DevPartsPage() {
  const [weight, setWeight] = useState('');
  const [step, setStep] = useState<string | null>(null);
  if (process.env.NODE_ENV === 'production') return <Redirect href="/" />;
  return (
    <View style={{ flex: 1 }}>
      <GlassDeckSky />
      <SafeAreaView edges={['top']} style={styles.column}>
        <GdScreenScroll keyboardShouldPersistTaps="handled" contentContainerStyle={styles.gap}>
          <GdWellSection icon="note" title="Guides">
            <GdAccordion
              items={TOOLS_GUIDE_STEPS}
              open={step}
              onToggle={(k) => setStep((s) => (s === k ? null : k))}
            />
          </GdWellSection>
          <GdWellSection icon="target" title="Weight" required>
            <GdField id="dev-weight" label="Weight" value={weight} onChangeText={setWeight} />
          </GdWellSection>
        </GdScreenScroll>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, paddingHorizontal: 16 },
  gap: { gap: 12 },
});
