import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassDeckSky } from '@gymos/ui';

/**
 * The frame every coach tab's stack stands in (O421): the sky drawn full-bleed behind it, so Apple's tab
 * controller, whose own background has no documented prop, is never what shows. Glass blurs what sits natively
 * behind it on iOS, so the dock still blurs this sky. Android would need a `GlassTarget` here (one per
 * provider, so one tab at a time); Android is out of the native build for now (O409).
 */
export const TabSky = ({ children }: { children: ReactNode }) => (
  <View style={styles.fill}>
    <View testID="tab-sky" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <GlassDeckSky />
    </View>
    {children}
  </View>
);

const styles = StyleSheet.create({ fill: { flex: 1 } });
