import { describe, expect, it } from 'vitest';
import {
  defaultAutoComplete,
  enterKeyHintForReturnKey,
  isPadKeyboard,
  keyboardTypeForInputMode,
  textContentTypeForAutoComplete,
  type EnterKeyHint,
  type ReturnKeyType,
} from './keyboard-map';

describe('keyboardTypeForInputMode', () => {
  it('maps numeric modes onto native pads that otherwise have no return key', () => {
    expect(keyboardTypeForInputMode('decimal')).toBe('decimal-pad');
    expect(keyboardTypeForInputMode('numeric')).toBe('number-pad');
    expect(keyboardTypeForInputMode('tel')).toBe('phone-pad');
    expect(isPadKeyboard('decimal-pad')).toBe(true);
    expect(isPadKeyboard('email-address')).toBe(false);
  });

  it('maps email/url onto keyboards that still have a return key', () => {
    expect(keyboardTypeForInputMode('email')).toBe('email-address');
    expect(keyboardTypeForInputMode('url')).toBe('url');
  });

  it('maps autocomplete onto iOS textContentType', () => {
    expect(textContentTypeForAutoComplete('one-time-code')).toBe('oneTimeCode');
    expect(textContentTypeForAutoComplete('new-password')).toBe('newPassword');
  });
});

describe('enterKeyHintForReturnKey', () => {
  it.each<[ReturnKeyType, EnterKeyHint]>([
    ['default', 'enter'],
    ['go', 'go'],
    ['next', 'next'],
    ['search', 'search'],
    ['send', 'send'],
    ['done', 'done'],
  ])('maps %s to %s', (returnKeyType, enterKeyHint) => {
    expect(enterKeyHintForReturnKey(returnKeyType)).toBe(enterKeyHint);
  });

  it('falls back to enter for an unsupported runtime value', () => {
    expect(Reflect.apply(enterKeyHintForReturnKey, undefined, ['unsupported'])).toBe('enter');
  });
});

describe('defaultAutoComplete', () => {
  it('prefers an explicit setting over secure entry and the input mode', () => {
    expect(
      defaultAutoComplete({ inputMode: 'email', secureTextEntry: true, autoComplete: 'off' }),
    ).toBe('off');
  });

  it.each(['email', 'tel'] as const)('prefers secure entry over the %s input mode', (inputMode) => {
    expect(defaultAutoComplete({ inputMode, secureTextEntry: true, autoComplete: undefined })).toBe(
      'current-password',
    );
  });

  it.each(['email', 'tel'] as const)('infers autocomplete for the %s input mode', (inputMode) => {
    expect(
      defaultAutoComplete({ inputMode, secureTextEntry: false, autoComplete: undefined }),
    ).toBe(inputMode);
  });

  it.each(['text', undefined] as const)('leaves autocomplete unset in %s mode', (inputMode) => {
    expect(
      defaultAutoComplete({ inputMode, secureTextEntry: false, autoComplete: undefined }),
    ).toBeUndefined();
  });
});
