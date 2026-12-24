import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { GdPressable } from './gd-pressable';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('@gymos/ui', () => ({
  useGdPress: () => ({ onPressIn: vi.fn(), onPressOut: vi.fn(), style: {} }),
}));

describe('GdPressable (web)', () => {
  it('draws a button that takes the colour around it, not the browser button colour', () => {
    const html = renderToStaticMarkup(
      <GdPressable role="button" aria-label="Back">
        <i />
      </GdPressable>,
    );
    expect(html).toMatch(/^<button[^>]*style="[^"]*color:inherit/);
  });
});
