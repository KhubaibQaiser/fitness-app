import { render, screen } from '@testing-library/react-native';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { Body, Muted, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * F2: the role scale's line heights are points on native. Tamagui 3 reads a bare number as a multiple of
 * the font size, so the login's 13 pt links (caption role, 18) drew 234 pt lines and pushed the screen's
 * top under the status bar.
 */
const lineOf = (text: string) =>
  StyleSheet.flatten(screen.getByText(text).props.style as StyleProp<TextStyle>);

describe('type roles on native', () => {
  it('keeps each line height in points under a screen-level font size', async () => {
    await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <Muted fontSize={13}>Create coach account</Muted>
        <Body>Sign in to your coaching workstation</Body>
      </TamaguiProvider>,
    );
    expect(lineOf('Create coach account')).toMatchObject({ fontSize: 13, lineHeight: 18 });
    expect(lineOf('Sign in to your coaching workstation')).toMatchObject({
      fontSize: 17,
      lineHeight: 22,
    });
  });
});
