import { isValidElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GdAvatarToken } from './gd-avatar-token';
import { GdAvatarToken as GdAvatarTokenNative } from './gd-avatar-token.native';

vi.mock('react-native', () => ({ Text: 'Text' }));
vi.mock('tamagui', () => ({ View: 'View' }));
vi.mock('react-native-reanimated', () => ({ default: { View: 'View' } }));
vi.mock('../gd-icon/gd-icon', () => ({ GdIcon: 'GdIcon' }));
vi.mock('../gd-far-plate/gd-far-plate', () => ({ GdFarPlate: 'GdFarPlate' }));
vi.mock('../gd-text-props', () => ({ gdTextProps: () => ({}) }));
vi.mock('../text-style', () => ({ gdTextStyle: () => ({}) }));
vi.mock('../use-gd-colors', () => ({ useGdColors: () => ({}) }));
vi.mock('./use-gd-token-pop', () => ({ useGdTokenPop: () => null }));
vi.mock('./use-gd-token-motion.native', () => ({ useGdTokenMotion: () => ({}) }));
vi.mock('../use-glass-deck-mode', () => ({ useGlassDeckMode: () => 'light' }));
vi.mock('../../motion/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const drawn = (node: ReactNode): string[] => {
  if (Array.isArray(node)) return node.flatMap(drawn);
  if (!isValidElement<{ name?: string; children?: ReactNode }>(node)) {
    return typeof node === 'string' ? [node] : [];
  }
  return node.type === 'GdIcon' ? [`icon:${node.props.name}`] : drawn(node.props.children);
};

describe.each([
  ['web', GdAvatarToken],
  ['native', GdAvatarTokenNative],
])('the %s avatar token', (_platform, Token) => {
  const token = (name: string) =>
    drawn(Token({ name, size: 'row', state: 'todo', look: 'glass' })).filter(
      (part) => !part.startsWith('.gd'),
    );

  it('draws the initials of a name', () => {
    expect(token('Ada Lovelace')).toContain('AL');
    expect(token('Ada Lovelace')).not.toContain('icon:user');
  });

  it('draws a person for a saved name with no letter or digit', () => {
    expect(token('?')).toContain('icon:user');
  });
});
