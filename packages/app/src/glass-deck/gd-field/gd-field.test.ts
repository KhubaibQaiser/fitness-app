import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GD_FORM } from '../../../../ui/src/glass-deck/gd-form-spec';
import { fakeReact, resetRuntime } from '../fake-react-test-runtime';

// The field is read as the element tree it returns; its parts and the ui package are stood in for.
const colors = { ink: 'ink', ink2: 'ink2', flag: 'flag', well: 'well', focus: 'focus' };
type FieldModel = { focused: boolean; edge: string | undefined };
const field: FieldModel & Record<string, unknown> = {
  c: colors,
  fieldFill: 'fill',
  reduced: false,
  focused: false,
  onFocus: () => undefined,
  onBlur: () => undefined,
  invalid: false,
  helper: 'normalised helper',
  error: undefined,
  messageId: 'x-m',
  a11y: { 'aria-invalid': false },
  edge: undefined,
  text: { label: {}, value: {}, helper: {}, error: {} },
};

vi.mock('react', async () => (await import('../fake-react-test-runtime')).fakeReact);
vi.mock('react-native', () => ({ Text: 'Text', TextInput: 'TextInput', View: 'RnView' }));
vi.mock('react-native-reanimated', () => ({ default: { View: 'AnimView', Text: 'AnimText' } }));
vi.mock('tamagui', () => ({ View: 'TView' }));
vi.mock('@gymos/ui', () => ({
  GD_FORM,
  GD_MS: { reduced: 120 },
  GD_FORM_STYLE_HREF: 'gd-form',
  gdFormWebCss: () => '',
  gdWellShadowWith: (_: unknown, edge?: string) => `well ${edge ?? 'no edge'}`,
  gdErrorEdgeShadow: (color: string) => `edge ${color}`,
  gdWellShadowNative: () => [],
  useGlassDeckMode: () => 'light',
}));
vi.mock('./components/gd-field-message/gd-field-message', () => ({ GdFieldMessage: 'Message' }));
vi.mock('../gd-password-reveal/gd-password-reveal', () => ({ GdPasswordReveal: 'Reveal' }));
vi.mock('../gd-shake/gd-shake', () => ({ GdShake: 'Shake' }));
vi.mock('./use-gd-field', () => ({ useGdField: () => field }));
vi.mock('./use-gd-field-motion.native', () => ({
  useGdFieldMotion: () => ({ wellStyle: {}, labelStyle: {} }),
}));

type El = { type: unknown; props: Record<string, unknown> };
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isEl = (value: unknown): value is El =>
  isRecord(value) && 'type' in value && isRecord(value.props);
const styleProps = (value: unknown) => (isRecord(value) ? value : {});
const findAll = (node: unknown, type: string): El[] => {
  if (Array.isArray(node)) return node.flatMap((n) => findAll(n, type));
  if (!isEl(node)) return [];
  const here = node.type === type ? [node] : [];
  return [...here, ...findAll(node.props.children, type)];
};

const props = (extra: Record<string, unknown> = {}) => ({
  id: 'si-email',
  label: 'Email',
  value: '',
  onChangeText: () => undefined,
  helper: '',
  ...extra,
});

beforeEach(() => {
  resetRuntime();
  Object.assign(field, { focused: false, edge: undefined });
});

describe.each([
  ['web', () => import('./gd-field')],
  ['native', () => import('./gd-field.native')],
])('GdField on %s (doc 9.11, 9.15)', (_name, load) => {
  const render = async (extra?: Record<string, unknown>) => {
    const { GdField } = await load();
    fakeReact.useRef(null);
    return GdField(props(extra));
  };

  it.runIf(_name === 'web')('keeps the value clear of what sits at the well’s end', async () => {
    const plain = findAll(await render(), 'TextInput')[0]?.props.style;
    expect(plain).toMatchObject({ paddingEnd: 16 });
    const tree = await render({
      trailing: { node: { type: 'Link', props: {} }, inputPadEnd: 96 },
    });
    expect(findAll(tree, 'TextInput')[0]?.props.style).toMatchObject({ paddingEnd: 96 });
    expect(findAll(findAll(tree, 'TView'), 'Link')).toHaveLength(1);
  });

  it('gives its shakeTrigger to the well', async () => {
    const tree = await render({ shakeTrigger: 3 });
    const shakes = findAll(tree, 'Shake');
    expect(shakes).toHaveLength(1);
    expect(shakes[0]?.props.trigger).toBe(3);
  });
  it('does not shake without one', async () => {
    const tree = await render();
    expect(findAll(tree, 'Shake')[0]?.props.trigger).toBe(0);
  });
  it('the shake wraps the well and its input, not the message line', async () => {
    const tree = await render({ password: true });
    const shake = findAll(tree, 'Shake')[0];
    expect(findAll(shake, 'TextInput')).toHaveLength(1);
    expect(findAll(shake, 'Reveal')).toHaveLength(1);
    expect(findAll(shake, 'Message')).toHaveLength(0);
  });
  it('describes the message line with the normalised helper and error, not the raw props', async () => {
    const tree = await render({ error: '' });
    const message = findAll(tree, 'Message')[0];
    expect(message?.props.helper).toBe('normalised helper');
    expect(message?.props.error).toBeUndefined();
  });
});

describe('GdField marks its secret input for the leaving copy of the panel (web, doc 9.10)', () => {
  const input = async (extra?: Record<string, unknown>) => {
    const { GdField } = await import('./gd-field');
    fakeReact.useRef(null);
    return findAll(GdField(props(extra)), 'TextInput')[0];
  };
  it('the password field carries dataSet gdSecret', async () => {
    expect((await input({ password: true }))?.props.dataSet).toEqual({ gdSecret: 'true' });
  });
  it('another field does not', async () => {
    expect((await input())?.props.dataSet).toBeUndefined();
  });
  it('fills the whole well: full width and height, so the value sits on the doc line (9.11; 1 px high without)', async () => {
    const style = (await input())?.props.style;
    expect(style).toMatchObject({ position: 'absolute', width: '100%', height: '100%' });
  });
});

describe('GdField with a unit and a group error line (web, doc 9.36, 9.37)', () => {
  const render = async (extra?: Record<string, unknown>) => {
    const { GdField } = await import('./gd-field');
    fakeReact.useRef(null);
    return GdField(props(extra));
  };
  it('shows the unit at the label row, hidden from assistive technology, and speaks it in the name', async () => {
    const tree = await render({ label: 'Weight', unit: { shown: 'kg', spoken: ', in kg' } });
    const unit = findAll(tree, 'Text').find((t) => t.props.children === 'kg');
    expect(unit?.props['aria-hidden']).toBe(true);
    expect(findAll(tree, 'TextInput')[0]?.props['aria-label']).toBe('Weight, in kg');
  });
  it('draws no message of its own in a group: the group has one line', async () => {
    const tree = await render({ group: { invalid: true, lineId: 'body-m' } });
    expect(findAll(tree, 'Message')).toHaveLength(0);
  });
});

describe('GdField on web, filled in by the browser (doc 9.11)', () => {
  it("rounds the input to the well, so the browser's autofill colour keeps the well's shape", async () => {
    const { GdField } = await import('./gd-field');
    fakeReact.useRef(null);
    const tree = GdField(props());
    const input = findAll(tree, 'TextInput')[0];
    expect(input?.props.style).toMatchObject({ borderRadius: GD_FORM.field.radius });
  });

  const drawn = async (state: Partial<FieldModel>) => {
    Object.assign(field, state);
    const { GdField } = await import('./gd-field');
    fakeReact.useRef(null);
    const tree = GdField(props());
    const styleOf = (type: string) => styleProps(findAll(tree, type)[0]?.props.style);
    return { input: styleOf('TextInput'), well: styleOf('TView') };
  };
  it('draws the focus ring on the input, above the autofill colour, and not on the well under it (B20)', async () => {
    const { input, well } = await drawn({ focused: true });
    expect(input).toMatchObject({
      outlineStyle: 'solid',
      outlineWidth: GD_FORM.field.focusRing,
      outlineOffset: GD_FORM.field.focusRingOffset,
      outlineColor: 'focus',
    });
    expect(well.outlineStyle).toBeUndefined();
  });
  it('draws the error edge on the input too, and not on the well under it (B20)', async () => {
    const { input, well } = await drawn({ edge: 'red' });
    expect(input.boxShadow).toBe('edge red');
    expect(well.boxShadow).toBe('well no edge');
    expect((await drawn({ edge: undefined })).input.boxShadow).toBe('none');
  });
  it('has no ring without focus (B20)', async () => {
    expect((await drawn({})).input.outlineStyle).toBe('none');
  });
});
