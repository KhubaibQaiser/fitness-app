'use client';

import { View } from 'react-native';
import { GD_FORM, GD_RADIUS, GLASS_TINTS, GlassDeckRecipe } from '@gymos/ui';
import { GdSkeletonBlock } from '../../glass-deck/gd-skeleton-block';
import { authSkeletonLeave } from './auth-motion';
import { AUTH } from './auth-spec';
import { useAuthArrive } from './use-auth-arrive';
import { useAuthLook } from './use-auth-look';

const { skeleton: spec } = AUTH;
const { field, panel, go } = GD_FORM;

/**
 * The panel while the screen loads (auth design.md 5.8): the sign-in form's own blocks at their final sizes,
 * so nothing moves when the form arrives. `shown` false keeps its size without drawing it (the first 150 ms);
 * `leaving` lays it over the arriving form and fades it out in place. Hidden from assistive technology.
 */
export const AuthSkeleton = ({ shown, leaving = false }: { shown: boolean; leaving?: boolean }) => {
  const { mode } = useAuthLook();
  const box = useAuthArrive(authSkeletonLeave, leaving);
  const well = (
    <GlassDeckRecipe
      recipe="well"
      radius={field.radius}
      style={{
        height: field.height,
        paddingVertical: spec.well.padY,
        paddingHorizontal: spec.well.padX,
      }}
    >
      <GdSkeletonBlock width={spec.well.label.width} height={spec.well.label.height} />
    </GlassDeckRecipe>
  );
  return (
    <View
      ref={box}
      aria-hidden
      pointerEvents="none"
      style={[
        { gap: panel.gap, opacity: shown ? 1 : 0 },
        leaving ? { position: 'absolute', top: 0, start: 0, end: 0 } : null,
      ]}
    >
      {well}
      {well}
      <View style={{ alignSelf: 'flex-end', margin: spec.link.margin }}>
        <GdSkeletonBlock width={spec.link.width} height={spec.link.height} />
      </View>
      <View
        style={{
          height: field.height,
          marginTop: go.extraTop,
          borderRadius: GD_RADIUS.well,
          backgroundColor: GLASS_TINTS[mode].field,
        }}
      />
      <View
        style={{
          marginTop: spec.footer.top,
          marginHorizontal: spec.footer.x,
          marginBottom: spec.footer.bottom,
        }}
      >
        <GdSkeletonBlock width={spec.footer.width} height={spec.footer.height} />
      </View>
    </View>
  );
};
