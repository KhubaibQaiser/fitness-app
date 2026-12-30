'use client';

import { Adapt, Select, Sheet, Text } from 'tamagui';
import { FieldBox } from '../../../field-box';
import { inputText } from '../../../field-css';
import { ChevronDown } from '../../../form-icons';
import type { CountryCodeSelectProps } from '../../phone-field-types';

/** Phones: a list picker in a sheet, named "Country code"; options read "UK +44". */
export const CountryCodeSelect = ({
  countries,
  country,
  onCountryChange,
}: CountryCodeSelectProps) => {
  const selected = countries.find((option) => option.code === country);
  return (
    <FieldBox invalid={false} width={112}>
      <Select value={country} onValueChange={onCountryChange}>
        <Select.Trigger
          flex={1}
          backgroundColor="transparent"
          borderWidth={0}
          minHeight={42}
          paddingHorizontal={12}
          flexDirection="row"
          alignItems="center"
          justifyContent="space-between"
          accessibilityLabel="Country code"
        >
          <Text {...inputText}>
            {selected ? `${selected.label} +${selected.callingCode}` : country}
          </Text>
          <ChevronDown size={16} color="fgSecondary" />
        </Select.Trigger>
        <Adapt platform="touch">
          <Sheet modal snapPoints={[60]} dismissOnSnapToBottom>
            <Sheet.Overlay opacity={1} backgroundColor="$scrim" />
            <Sheet.Handle />
            <Sheet.Container>
              <Sheet.Background backgroundColor="$bgRaised" />
              <Sheet.ScrollView>
                <Adapt.Contents />
              </Sheet.ScrollView>
            </Sheet.Container>
          </Sheet>
        </Adapt>
        <Select.Content>
          <Select.Viewport>
            {countries.map((option) => (
              <Select.Item key={option.code} value={option.code} minHeight={48}>
                <Select.ItemText {...inputText}>
                  {`${option.label} +${option.callingCode}`}
                </Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select>
    </FieldBox>
  );
};
