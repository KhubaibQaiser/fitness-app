'use client';

import type { Ref } from 'react';
import { View as RnView } from 'react-native';
import { View } from 'tamagui';
import {
  GD_FORM,
  GD_FORM_STYLE_HREF,
  gdErrorEdgeShadow,
  gdFormWebCss,
  gdWellShadowWith,
} from '@gymos/ui';
import { GdFieldLabel } from '../gd-field/components/gd-field-label';
import { gdFieldRing } from '../gd-field/gd-field-ring';
import type { GdFieldProps, GdInputInstance } from '../gd-field/gd-field-types';
import { useGdField } from '../gd-field/use-gd-field';
import { gdWebStyle } from '../gd-web-style';
import { GdHeightPart } from './components/gd-height-part';

const { field, pair } = GD_FORM;

export const GdHeightField = ({
  id,
  feet,
  inches,
  onFeet,
  onInches,
  onBlurFeet,
  onBlurInches,
  required = false,
  group,
  feetRef,
  inchesRef,
  input,
}: {
  id: string;
  feet: string;
  inches: string;
  onFeet: (text: string) => void;
  onInches: (text: string) => void;
  onBlurFeet?: () => void;
  onBlurInches?: () => void;
  required?: boolean;
  group: { invalid: boolean; lineId: string };
  feetRef?: Ref<GdInputInstance> | undefined;
  inchesRef?: Ref<GdInputInstance> | undefined;
  input?: GdFieldProps['input'];
}) => {
  const f = useGdField({ id, required, group });
  const well = gdWellShadowWith(f.c);
  return (
    <RnView role="group" aria-label="Height" style={{ minWidth: 0 }}>
      <style href={GD_FORM_STYLE_HREF} precedence="default">
        {gdFormWebCss()}
      </style>
      <View
        className={`gd-field-ease${f.reduced ? ' gd-rm' : ''}`}
        style={gdWebStyle({
          position: 'relative',
          flexDirection: 'row',
          height: field.height,
          borderRadius: field.radius,
          backgroundColor: f.focused ? f.fieldFill : f.c.well,
          boxShadow: f.edge === undefined ? well : `${gdErrorEdgeShadow(f.edge)}, ${well}`,
          ...(f.focused ? gdFieldRing(f.c.focus) : null),
        })}
      >
        <GdFieldLabel f={f} label="Height" required={required} />
        <GdHeightPart
          f={f}
          id={`${id}-ft`}
          name="Feet"
          unit="ft"
          value={feet}
          onChangeText={onFeet}
          onBlur={onBlurFeet}
          required={required}
          inputRef={feetRef}
          input={{ inputMode: 'numeric', ...input }}
        />
        <GdHeightPart
          f={f}
          id={`${id}-in`}
          name="Inches"
          unit="in"
          value={inches}
          onChangeText={onInches}
          onBlur={onBlurInches}
          required={false}
          inputRef={inchesRef}
          input={{ inputMode: 'decimal', ...input }}
        />
        <RnView
          aria-hidden
          style={{
            position: 'absolute',
            start: '50%',
            top: pair.lineTop,
            width: pair.lineWidth,
            height: pair.lineHeight,
            backgroundColor: f.c.rule,
          }}
        />
      </View>
    </RnView>
  );
};
