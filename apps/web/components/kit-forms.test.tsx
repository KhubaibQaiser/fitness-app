import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * F5b, web: the kit's forms and overlays render with their roles, names and states, and React logs no
 * unknown-prop (or any other) warning while they do. Server render, the way the web build first paints.
 */

// The web build aliases react-native to react-native-web (next.config.mjs); so does this test.
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => ({
  Svg: ({ children }: { children?: ReactNode }) => <svg aria-hidden>{children}</svg>,
  Path: () => <path />,
  Circle: () => <circle />,
}));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
// The kit's files one by one: the barrel also loads native-only packages a node test can't run.
const { FormField } = await import('../../../packages/ui/src/components/form-field');
const { GramsStepper } = await import('../../../packages/ui/src/components/grams-stepper');
const { PhoneField } = await import('../../../packages/ui/src/components/phone-field');
const { HeightField } = await import('../../../packages/ui/src/components/height-field');
const { SignaturePad } = await import('../../../packages/ui/src/components/signature-pad');
const { PaceSlider } = await import('../../../packages/ui/src/components/pace-slider');
const { DataTable } = await import('../../../packages/ui/src/components/data-table');
const { CalendarPanel } = await import('../../../packages/ui/src/components/calendar-panel');
const { DateField } = await import('../../../packages/ui/src/components/date-field');

const errors: unknown[][] = [];
beforeAll(() => {
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => errors.push(args));
});
afterAll(() => {
  vi.restoreAllMocks();
});

const html = (node: ReactNode) =>
  renderToString(
    <TamaguiProvider config={config} defaultTheme="light">
      {node}
    </TamaguiProvider>,
  );
const noop = () => undefined;

describe('kit forms and overlays on web (F5b)', () => {
  it('form field: visible label, unit read first, error with aria-invalid', () => {
    const out = html(
      <FormField
        label="Weight"
        value="82.4"
        onChangeText={noop}
        unit="kg"
        error="Enter a weight"
      />,
    );
    expect(out).toMatch(/<label[^>]*for="[^"]+"[^>]*>Weight/);
    expect(out).toMatch(/aria-invalid="true"/);
    expect(out).toMatch(/aria-describedby="[^"]*-unit [^"]*-error"/);
    expect(out).toContain('Enter a weight');
  });

  it('grams stepper: two named buttons and the 0 g message', () => {
    const out = html(<GramsStepper label="Chicken breast" value="0" onChangeText={noop} />);
    expect(out).toContain('aria-label="Decrease by 10 g"');
    expect(out).toContain('aria-label="Increase by 10 g"');
    expect(out).toContain('0 g is the lowest. To take it off the plan, remove the item.');
  });

  it('phone field: a "Country code" select and a named number box', () => {
    const out = html(
      <PhoneField
        label="Mobile number"
        countries={[
          { code: 'GB', label: 'UK', callingCode: '44' },
          { code: 'PK', label: 'PK', callingCode: '92' },
        ]}
        country="GB"
        onCountryChange={noop}
        number="7700 900014"
        onNumberChange={noop}
      />,
    );
    expect(out).toMatch(/<select[^>]*aria-label="Country code"/);
    expect(out).toContain('UK +44');
    expect(out).toContain('aria-label="Mobile number"');
  });

  it('height field: ft-in is a group named Height with Feet and Inches', () => {
    const out = html(
      <HeightField
        unit="ft_in"
        valueCm=""
        valueFt="5"
        valueIn="8"
        onChangeCm={noop}
        onChangeFt={noop}
        onChangeIn={noop}
      />,
    );
    expect(out).toMatch(
      /role="group"[^>]*aria-label="Height"|aria-label="Height"[^>]*role="group"/,
    );
    expect(out).toContain('aria-label="Feet"');
    expect(out).toContain('aria-label="Inches"');
  });

  it('signature pad: an image named by its label, Clear always there, the fix message', () => {
    const out = html(
      <SignaturePad surface={null} onChange={noop} error="Sign in the box to continue." />,
    );
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Clear signature"');
    expect(out).toContain('Sign in the box to continue.');
    expect(out).not.toMatch(/disabled=""/);
  });

  it('pace slider: a slider read in words, stopped at the floor with its message', () => {
    const out = html(
      <PaceSlider
        ariaLabel="Target calories"
        min={2400}
        max={1200}
        value={1500}
        onChange={noop}
        ticks={[
          { value: 2140, label: 'Gentle' },
          { value: 1890, label: 'Standard' },
          { value: 1640, label: 'Aggressive' },
        ]}
        valueText="0.85 kg a week · 1,500 kcal a day"
        floor={1500}
      />,
    );
    expect(out).toContain('role="slider"');
    expect(out).toContain('aria-valuetext="0.85 kg a week · 1,500 kcal a day, at the floor"');
    expect(out).toContain('At the floor.');
    expect(out).toContain('Aggressive');
    // F2's grouping with a no-break space, isolated LTR (issues #201 and #202).
    expect(out).toContain('<bdi dir="ltr">1,500 kcal</bdi>');
  });

  it('data table: a named region and caption, aria-sort on the sorted column only', () => {
    const out = html(
      <DataTable
        caption="Clients, 1 of 1, sorted by last check-in, oldest first"
        regionLabel="Roster table"
        columns={[
          {
            key: 'client',
            header: 'Client',
            width: 240,
            sortable: true,
            render: (r: { n: string }) => r.n,
          },
          {
            key: 'last',
            header: 'Last check-in',
            width: 160,
            sortable: true,
            render: () => '6 Aug',
          },
        ]}
        rows={[{ n: 'Demo client 22' }]}
        rowKey={(r: { n: string }) => r.n}
        sort={{ key: 'last', direction: 'ascending' }}
        onSortChange={noop}
      />,
    );
    expect(out).toContain('role="region" aria-label="Roster table"');
    expect(out.match(/aria-sort=/g)).toHaveLength(1);
    expect(out).toContain('aria-sort="ascending"');
    expect(out).toContain('Demo client 22');
  });

  it('calendar: days named in full, the latest-date fix, month and year buttons', () => {
    const out = html(
      <CalendarPanel
        value="2026-11-20"
        today="2026-11-23"
        min="1906-01-01"
        max="2026-11-22"
        onPick={noop}
      />,
    );
    expect(out).toContain('aria-label="Friday, 20 November 2026, selected"');
    expect(out).toContain('aria-label="Monday, 23 November 2026, unavailable, today"');
    expect(out).toContain('aria-label="Sunday, 6 December 2026, unavailable"');
    expect(out).toContain('aria-label="Choose month, November"');
    expect(out).toContain('aria-label="Choose year, 2026"');
  });

  it('date field: a labelled button that opens a dialog, never disabled', () => {
    const out = html(
      <DateField label="Date of birth" value="1991-03-14" onChange={noop} hint="14 March 1991" />,
    );
    expect(out).toContain('aria-haspopup="dialog"');
    expect(out).toContain('14 Mar 1991');
    expect(out).not.toMatch(/disabled=""/);
  });

  it('logs no React warning, unknown props included', () => {
    expect(errors).toEqual([]);
  });
});
