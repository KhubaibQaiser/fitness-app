import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
// The barrel's date field (F5b's, which removes this package) ships TSX source a node test can't load.
vi.mock('react-native-ui-datepicker', () => ({
  default: () => null,
  useDefaultStyles: () => ({}),
}));

/**
 * F5a on web: the kit renders with React's console watched (no unknown-prop warnings), and each component's
 * role, accessible name and state reach the DOM as `role` and `aria-*` (bug 19, kit sheet §9).
 */
const render = async () => {
  const ui = await import('@gymos/ui');
  const noop = vi.fn();
  return renderToString(
    <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
      <ui.PrimaryButton onPress={noop}>Save plan</ui.PrimaryButton>
      <ui.PrimaryButton loading onPress={noop}>
        Saving plan
      </ui.PrimaryButton>
      <ui.OutlineButton density="sm" onPress={noop}>
        Cancel
      </ui.OutlineButton>
      <ui.GhostButton onPress={noop}>Skip</ui.GhostButton>
      <ui.DangerButton density="lg" onPress={noop}>
        Remove client
      </ui.DangerButton>
      <ui.IconButton aria-label="Close" onPress={noop} />
      <ui.IosSwitch
        checked
        onCheckedChange={noop}
        aria-label="Email me when a check-in is overdue"
      />
      <ui.SegmentedControl
        options={[
          { value: 'w', label: 'Week' },
          { value: 'm', label: 'Month' },
        ]}
        value="w"
        onChange={noop}
        ariaLabel="Chart range"
      />
      <ui.FilterChip label="Overdue" count={12} pressed onPress={noop} />
      <ui.CheckboxChip label="Vegetarian" checked onCheckedChange={noop} />
      <ui.StatusChip tone="draft" label="Draft" />
      <ui.StatusChip tone="severeAllergy" label="Peanut allergy" />
      <ui.Card>
        <ui.Text>Card</ui.Text>
      </ui.Card>
      <ui.AlertBanner tone="info" title="Signature needed" announce>
        The client hasn't signed yet.
      </ui.AlertBanner>
      <ui.EmptyState title="No clients yet" hint="Add your first client." />
      <ui.ErrorState message="Couldn't load clients" retry={noop} />
      <ui.LoadingState label="Loading clients" />
      <ui.NotificationRow title="Demo client 22 checked in" time="2 h ago" unread onPress={noop} />
      <ui.ListRow title="Units" subtitle="Metric · kg, cm" onPress={noop} />
      <ui.QueueRow clientId="c22" name="Demo client 22" reason="Weighed 84.5 kg" onPress={noop} />
      <ui.Avatar id="c14" name="Demo client 14" alone />
      <ui.Icon icon={ui.ChevronRight} mirrorInRtl />
      <ui.Menu
        label="More actions for Demo client 14"
        items={[{ label: 'Edit goal', onSelect: noop }]}
      />
    </ui.TamaguiProvider>,
  );
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the F5a kit on web', () => {
  it('renders with no unknown-prop or invalid-DOM warnings', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const warn = vi.spyOn(console, 'warn').mockImplementation(vi.fn());
    await render();
    const said = [...error.mock.calls, ...warn.mock.calls].map((call) =>
      call.map(String).join(' '),
    );
    expect(
      said.filter((line) =>
        /React does not recognize|Unknown (event handler )?prop|Invalid DOM property|non-boolean attribute/i.test(
          line,
        ),
      ),
    ).toEqual([]);
    // The first test loads and transforms the whole `@gymos/ui` barrel, which takes over 5 s on CI runners.
  }, 30_000);

  it('maps names, roles and states to the DOM', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const html = await render();
    expect(html).toMatch(/role="button"[^>]*aria-busy="true"|aria-busy="true"[^>]*role="button"/);
    expect(html).toContain('aria-label="Close"');
    expect(html).toMatch(/role="switch"/);
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Chart range"');
    expect(html).toContain('role="radio"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('<bdi dir="ltr">12</bdi>');
    expect(html).toContain('role="checkbox"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Loading clients"');
    expect(html).toContain('aria-label="Unread. Demo client 22 checked in. 2 h ago"');
    expect(html).toContain('aria-label="Units, Metric · kg, cm"');
    expect(html).toContain('role="link"');
    expect(html).toMatch(
      /role="img"[^>]*aria-label="Demo client 14"|aria-label="Demo client 14"[^>]*role="img"/,
    );
    expect(html).toContain('aria-haspopup="menu"');
  }, 30_000);

  it('draws the check glyph on the Material switch thumb only when on (the owner, Q15)', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const ui = await import('@gymos/ui');
    const draw = (checked: boolean) =>
      renderToString(
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          <ui.IosSwitch checked={checked} onCheckedChange={vi.fn()} aria-label="Weekly summary" />
        </ui.TamaguiProvider>,
      );
    expect(draw(true)).toContain('<svg');
    expect(draw(false)).not.toContain('<svg');
  }, 30_000);
});
