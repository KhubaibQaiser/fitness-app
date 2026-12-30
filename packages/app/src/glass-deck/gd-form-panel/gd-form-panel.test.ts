import { isValidElement, type ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GD_FORM } from '../../../../ui/src/glass-deck/gd-form-spec';

vi.mock('react', async (original) => ({
  ...(await original<{ isValidElement: typeof isValidElement }>()),
  ...(await import('../fake-react-test-runtime')).fakeReact,
}));
vi.mock('react-native', () => ({ View: 'View' }));
vi.mock('@gymos/platform', () => ({ GlassDeckSurface: 'Surface' }));
vi.mock('@gymos/ui', () => ({ GD_FORM }));
vi.mock('./components/gd-panel-content', () => ({ GdPanelContent: 'Content' }));
vi.mock('../use-gd-forwarded-ref', () => ({ useGdForwardedRef: () => ({ current: null }) }));
vi.mock('./use-gd-panel-exchange', () => ({
  useGdPanelExchange: () => ({
    arrive: { current: null },
    leave: { current: null },
    onLeave: () => undefined,
  }),
}));
vi.mock('./use-gd-panel-resize', () => ({ useGdPanelResize: () => undefined }));

const isElement = isValidElement<Record<string, unknown>>;
const findAll = (node: unknown, type: string): ReactElement<Record<string, unknown>>[] => {
  if (Array.isArray(node)) return node.flatMap((n: unknown) => findAll(n, type));
  if (!isElement(node)) return [];
  return [...(node.type === type ? [node] : []), ...findAll(node.props.children, type)];
};

const panelElement = (node: unknown) => {
  if (!isElement(node)) throw new Error('Expected a form panel element');
  return node;
};

describe('the web panel (doc 9.10)', () => {
  it('is a labelled group, focusable by script only, holding the content keyed by contentKey', async () => {
    const { GdFormPanel } = await import('./gd-form-panel');
    const tree = panelElement(
      GdFormPanel({ contentKey: 'signin', labelledBy: 'say', children: 'x' }),
    );
    expect(tree.props.role).toBe('group');
    expect(tree.props['aria-labelledby']).toBe('say');
    expect(tree.props.tabIndex).toBe(-1);
    const content = panelElement(findAll(tree, 'Content')[0]);
    expect(content.props.contentKey).toBe('signin');
    expect(content.key).toBe('signin');
  });
  it('keeps a layer for the leaving copy: absolute at the 12 px padding, hidden from assistive technology', async () => {
    const { GdFormPanel } = await import('./gd-form-panel');
    const tree = panelElement(
      GdFormPanel({ contentKey: 'signin', labelledBy: 'say', children: 'x' }),
    );
    const layer = findAll(tree, 'View').find((v) => v.props['aria-hidden'] === true);
    expect(layer?.props.style).toMatchObject({ position: 'absolute', start: 12, end: 12, top: 12 });
  });
});
