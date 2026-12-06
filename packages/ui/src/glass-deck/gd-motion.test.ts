import { describe, expect, it } from 'vitest';
import { designDoc, docRows } from './doc-tables';
import { cssBezier, GD_BEZIER, GD_MS, GD_SPRINGS } from './gd-motion';
import { gdSpringCurve, sampleSpring, springLinearCss } from './gd-spring-curve';

/** The doc writes `.3`, the code `0.3`. */
const noZero = (s: string) => s.replace(/\b0\./g, '.');

/** The doc's spring table (10.1): name to [stiffness, damping, settle ms, overshoot %]. */
const docSprings = () => {
  const rows = new Map<string, number[]>();
  for (const line of designDoc().split('\n')) {
    const m = /^\| (Control|Layout|Turn) +\| (\d+) +\| (\d+) +\| (\d+) ms +\| ([\d.]+)% +\|/.exec(
      line,
    );
    if (m) rows.set(String(m[1]).toLowerCase(), m.slice(2).map(Number));
  }
  return rows;
};

describe('springs against doc 10.1', () => {
  const doc = docSprings();
  const row = (name: string) => {
    const r = doc.get(name);
    if (r === undefined) throw new Error(`no ${name} row`);
    return r;
  };
  it('finds all three rows', () =>
    expect([...doc.keys()].sort()).toEqual(['control', 'layout', 'turn']));
  for (const name of ['control', 'layout', 'turn'] as const) {
    it(`${name}: stiffness, damping, mass 1`, () => {
      const [stiffness, damping] = row(name);
      expect(GD_SPRINGS[name]).toEqual({ stiffness, damping, mass: 1 });
    });
    it(`${name}: settles and overshoots as the doc computed`, () => {
      const [, , settle, overshoot] = row(name);
      const curve = gdSpringCurve(name);
      expect(curve.durationMs).toBe(settle);
      expect(+(curve.overshoot * 100).toFixed(1)).toBe(overshoot);
    });
  }
  it('samples 41 points that start at 0 and end on exactly 1', () => {
    const { points } = sampleSpring(380, 32);
    expect(points).toHaveLength(41);
    expect(points[0]).toBe(0);
    expect(points[40]).toBe(1);
    expect(springLinearCss(gdSpringCurve('control')).startsWith('linear(0,')).toBe(true);
  });
  it('rejects a spring that is not under-damped', () => {
    expect(() => sampleSpring(100, 20)).toThrow(/under-damped/);
  });
});

describe('durations and curves against doc 10.2', () => {
  const rows = docRows('### 10.2', '### 10.3');
  const cell = (name: string) => String(rows.get(name)?.[0]);
  it('durations', () => {
    expect(cell('t-press')).toBe(`${GD_MS.press} ms`);
    expect(cell('t-fade')).toBe(`${GD_MS.fade} ms`);
    expect(cell('t-move')).toBe(`${GD_MS.move} ms`);
    expect(cell('t-ui')).toBe(`${GD_MS.ui} ms`);
    expect(cell('t-rel')).toBe(`${GD_MS.release} ms`);
    expect(cell('t-card')).toBe(`${GD_MS.card} ms`);
  });
  it('curves', () => {
    expect(cell('sp-card')).toBe(noZero(cssBezier(GD_BEZIER.card)));
    expect(cell('out (CSS)')).toBe(noZero(cssBezier(GD_BEZIER.out)));
    expect(cell('OUT (script)')).toBe(noZero(cssBezier(GD_BEZIER.scriptOut)));
    expect(cell('IN (script)')).toBe(noZero(cssBezier(GD_BEZIER.scriptIn)));
  });
  it('the default curve and the linear() fallback are the doc text', () => {
    const doc = designDoc();
    expect(doc).toContain(`\`${noZero(cssBezier(GD_BEZIER.ease))}\``);
    expect(doc).toContain(`\`${noZero(cssBezier(GD_BEZIER.controlFallback))}\``);
  });
  it('the roll and arrival numbers are the doc text', () => {
    const doc = designDoc();
    expect(doc).toContain(`(${GD_MS.rollOut} ms, \`IN\`)`);
    expect(doc).toContain(`(${GD_MS.rollIn} ms, \`OUT\`)`);
    expect(doc).toContain(`over ${GD_MS.arrive} ms (\`OUT\`)`);
    expect(doc).toContain(`over ${GD_MS.reduced} ms`);
  });
});
