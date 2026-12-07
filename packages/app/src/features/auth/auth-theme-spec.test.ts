import { describe, expect, it } from 'vitest';
import { authThemeToggleState } from './auth-theme-spec';

describe('the theme toggle shows the theme in use and says what a press does', () => {
  it('light: a sun, "Switch to dark theme", the next theme is dark', () => {
    expect(authThemeToggleState('light')).toEqual({
      icon: 'sun',
      name: 'Switch to dark theme',
      next: 'dark',
    });
  });
  it('dark: a moon, "Switch to light theme", the next theme is light', () => {
    expect(authThemeToggleState('dark')).toEqual({
      icon: 'moon',
      name: 'Switch to light theme',
      next: 'light',
    });
  });
});
