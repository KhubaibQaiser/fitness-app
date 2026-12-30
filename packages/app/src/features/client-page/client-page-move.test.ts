// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { clientPageMove } from './client-page-move';

// `@gymos/ui` loads react-native, which the node runner cannot parse; the move needs only these two exports.
vi.mock('@gymos/ui', async () => ({
  ...(await import('../../../../ui/src/glass-deck/gd-open-move')),
  gdSpringEasing: () => 'linear',
}));

describe('clientPageMove', () => {
  it.each(['open', 'back'] as const)(
    'runs %s when the pane is measured as a DOMRect (phone)',
    async (dir) => {
      const animate = vi.fn(() => ({ finished: Promise.resolve() }));
      const host = document.createElement('section');
      const pane = document.createElement('section');
      const content = document.createElement('section');
      host.style.direction = 'ltr';
      host.append(pane);
      pane.append(content);
      host.getBoundingClientRect = () => new DOMRect(0, 0, 390, 844);
      pane.getBoundingClientRect = () => new DOMRect(16, 8, 358, 700);
      Object.defineProperty(pane, 'animate', { value: animate });
      Object.defineProperty(content, 'animate', { value: vi.fn() });
      const row = { x: 16, y: 200, width: 358, height: 72 };

      await clientPageMove(pane, content, row, dir);
      expect(animate).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            top: dir === 'open' ? '200px' : '8px',
            insetInlineEnd: '16px',
          }),
          expect.objectContaining({
            top: dir === 'open' ? '8px' : '200px',
            insetInlineEnd: '16px',
          }),
        ],
        expect.objectContaining({ fill: dir === 'open' ? 'backwards' : 'forwards' }),
      );
    },
  );
});
