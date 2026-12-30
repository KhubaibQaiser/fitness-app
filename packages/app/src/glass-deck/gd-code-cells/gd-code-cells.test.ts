import { isValidElement, type ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GD_FORM } from '@gymos/ui';
import { fakeReact, resetRuntime } from '../fake-react-test-runtime';

const f = {
  focused: true,
  c: { ink: 'ink', ink2: 'ink2', flag: 'flag' },
  text: { label: {} },
  edge: undefined,
  helper: 'h',
  error: undefined,
  messageId: 'c-m',
  invalid: false,
  a11y: {},
  onFocus: () => undefined,
  onBlur: () => undefined,
};
const k = {
  f,
  cells: [{ digit: '', active: true, caret: true }],
  delays: [0],
  arrive: false,
  selection: { start: 0, end: 0 },
  inputFontSize: 16,
  onChangeText: () => undefined,
};

const form = vi.hoisted(
  () =>
    ({
      cells: {
        gap: 8,
        height: 56,
        labelTop: 2,
        topPadding: 24,
        input: { inputMode: 'numeric', autoComplete: 'one-time-code' },
      },
      field: { labelStart: 16, asterisk: { char: '*', gap: 3, weight: 600 } },
    }) satisfies {
      cells: Pick<typeof GD_FORM.cells, 'gap' | 'height' | 'labelTop' | 'topPadding' | 'input'>;
      field: Pick<typeof GD_FORM.field, 'labelStart' | 'asterisk'>;
    },
);

vi.mock('react', async (original) => ({
  ...(await original<{ isValidElement: typeof isValidElement }>()),
  ...(await import('../fake-react-test-runtime')).fakeReact,
}));
vi.mock('react-native', () => ({ Text: 'Text', TextInput: 'TextInput', View: 'RnView' }));
vi.mock('tamagui', () => ({ View: 'TView' }));
vi.mock('@gymos/ui', () => ({
  GD_FORM: form,
  GD_FORM_STYLE_HREF: 'gd-form',
  gdFormWebCss: () => '',
}));
vi.mock('./components/gd-code-cell/gd-code-cell', () => ({ GdCodeCell: 'Cell' }));
vi.mock('./components/gd-code-cell/gd-code-cell.native', () => ({ GdCodeCell: 'Cell' }));
vi.mock('../gd-field/components/gd-field-message/gd-field-message', () => ({
  GdFieldMessage: 'Message',
}));
vi.mock('../gd-field/components/gd-field-message/gd-field-message.native', () => ({
  GdFieldMessage: 'Message',
}));
vi.mock('../gd-shake/gd-shake', () => ({ GdShake: 'Shake' }));
vi.mock('../gd-shake/gd-shake.native', () => ({ GdShake: 'Shake' }));
vi.mock('./use-gd-code-cells', () => ({ useGdCodeCells: () => k }));
vi.mock('../use-gd-forwarded-ref', () => ({ useGdForwardedRef: () => fakeReact.useRef(null) }));

const findAll = (node: unknown, type: string): ReactElement<Record<string, unknown>>[] => {
  if (Array.isArray(node)) return node.flatMap((n: unknown) => findAll(n, type));
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  return [...(node.type === type ? [node] : []), ...findAll(node.props.children, type)];
};
const flat = (style: unknown): Record<string, unknown> => {
  const list: unknown[] = Array.isArray(style) ? style : [style];
  const out: Record<string, unknown> = {};
  for (const one of list) Object.assign(out, one ?? {});
  return out;
};

beforeEach(() => resetRuntime());

describe.each([
  ['web', () => import('./gd-code-cells')],
  ['native', () => import('./gd-code-cells.native')],
])('GdCodeCells on %s (doc 9.13, 9.15)', (_name, load) => {
  it('the label stays ink-2 while the input has focus, and the shake wraps the cells only', async () => {
    const { GdCodeCells } = await load();
    const tree = GdCodeCells({
      id: 'c',
      value: '',
      onChangeText: () => undefined,
      shakeTrigger: 2,
    });
    const label = findAll(tree, 'Text')[0];
    expect(flat(label?.props.style).color).toBe('ink2');
    const shake = findAll(tree, 'Shake')[0];
    expect(shake?.props.trigger).toBe(2);
    expect(findAll(shake, 'Cell')).toHaveLength(1);
    expect(findAll(shake, 'TextInput')).toHaveLength(0);
  });
  it('Enter in the code input submits: the handler of the screen reaches the input (auth 8.2)', async () => {
    const { GdCodeCells } = await import('./gd-code-cells');
    const onSubmitEditing = vi.fn();
    const tree = GdCodeCells({
      id: 'c',
      value: '',
      onChangeText: () => undefined,
      onSubmitEditing,
    });
    expect(findAll(tree, 'TextInput')[0]?.props.onSubmitEditing).toBe(onSubmitEditing);
  });
});

it('keeps native one-time-code autofill and the numeric keyboard', async () => {
  const { GdCodeCells } = await import('./gd-code-cells.native');
  const tree = GdCodeCells({ id: 'c', value: '', onChangeText: () => undefined });
  expect(findAll(tree, 'TextInput')[0]?.props).toMatchObject({
    textContentType: 'oneTimeCode',
    autoComplete: 'sms-otp',
    keyboardType: 'number-pad',
  });
});

describe('GdCodeCells marks its input for the leaving copy of the panel (web, doc 9.10)', () => {
  it('the code input carries dataSet gdSecret', async () => {
    const { GdCodeCells } = await import('./gd-code-cells');
    const tree = GdCodeCells({
      id: 'c',
      value: '',
      onChangeText: () => undefined,
    });
    expect(findAll(tree, 'TextInput')[0]?.props.dataSet).toEqual({ gdSecret: 'true' });
  });
  it('the hidden input spans the cells: full width, the cells\u2019 height (9.13)', async () => {
    const { GdCodeCells } = await import('./gd-code-cells');
    const tree = GdCodeCells({
      id: 'c',
      value: '',
      onChangeText: () => undefined,
    });
    expect(flat(findAll(tree, 'TextInput')[0]?.props.style)).toMatchObject({
      width: '100%',
      height: form.cells.height,
    });
  });
});
