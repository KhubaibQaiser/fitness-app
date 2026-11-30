// Writes packages/ui/src/tokens/floodlight.generated.ts from docs/revamp/reference/tokens.floodlight.json.
// Run `pnpm --filter @gymos/ui tokens:generate` after editing the JSON. `--check` exits 1 when the module is
// out of date; src/tokens/floodlight.test.ts runs it, so CI fails on a stale module.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const SOURCE = 'docs/revamp/reference/tokens.floodlight.json';
const TARGET = 'packages/ui/src/tokens/floodlight.generated.ts';
const MODES = ['light', 'dark'];
const STATUSES = ['success', 'warning', 'danger', 'info'];

// Changes from the approved token sheet (rulings O52), applied on top of the reference JSON, which stays as
// the research left it. docs/revamp/mocks/F1/token-sheet.html applies the same ones.
const APPROVED = {
  // D1: volt appears only under viz.*; the milestone highlight uses accent.aqua.*.
  dropPrefixes: ['accent.volt.'],
  // D1: warning fills use amber step 500 or darker, in both modes.
  semantic: { 'status.warning.solid': '{primitive.color.amber.500}' },
  // The brand text on the wash is under 4.5:1, so the selected tab uses the wash-text tone (F3's mock).
  component: { 'tabBar.itemSelected': '{action.washText}' },
  // The JSON gives the dark overlay colour only in its $description; the approved F5 kit sheet (O66, Part C)
  // draws this shadow.
  darkOverlay: '0 12px 32px -8px rgba(0,0,0,0.65)',
};

// The theme keys that switch between solid and glass (tokens.md §2.2). Solid themes use the bg/border values.
const CHROME_KEYS = {
  chromeBg: { glass: 'chrome', solid: 'bg.surface' },
  chromeBorder: { glass: 'border', solid: 'border.subtle' },
  sheetBg: { glass: 'sheet', solid: 'bg.raised' },
};
const GLASS_REF_KEY = { 'glass.chrome': 'chromeBg', 'glass.sheet': 'sheetBg' };

const HEX = /^#[0-9A-F]{6}$/;
const RGBA = /^rgba\((\d{1,3}),(\d{1,3}),(\d{1,3}),(0(\.\d+)?|1)\)$/;
const REF = /\{([^}]+)\}/g;

const camel = (path) =>
  path
    .split('.')
    .map((part, i) => (i ? part[0].toUpperCase() + part.slice(1) : part))
    .join('');

function at(json, path) {
  return path.split('.').reduce((node, key) => {
    if (node === null || typeof node !== 'object' || !(key in node))
      throw new Error(`${SOURCE}: unknown token path "${path}"`);
    return node[key];
  }, json);
}

/** Leaf tokens (objects with $value) under `node`, as [dotted path, token] pairs. */
function leaves(node, prefix = '') {
  const out = [];
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('$')) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && '$value' in value) out.push([path, value]);
    else if (value !== null && typeof value === 'object' && !Array.isArray(value))
      out.push(...leaves(value, path));
  }
  return out;
}

/** A colour value: a literal hex or rgba(), or a {ref} relative to semantic.<mode>.color, followed to the end. */
function resolveColor(json, mode, value) {
  const ref = typeof value === 'string' && value.match(/^\{(.+)\}$/);
  if (!ref) {
    if (typeof value !== 'string' || !(HEX.test(value) || RGBA.test(value)))
      throw new Error(`${SOURCE}: ${JSON.stringify(value)} is not a #RRGGBB or rgba() colour`);
    return value;
  }
  const path = /^(primitive|semantic|glass)\./.test(ref[1])
    ? ref[1]
    : `semantic.${mode}.color.${ref[1]}`;
  return resolveColor(json, mode, at(json, path).$value);
}

function checkResolved(path, token, hex) {
  const want = token.$extensions?.resolved;
  if (want !== undefined && want !== hex)
    throw new Error(`${SOURCE}: ${path} resolves to ${hex}, but $extensions.resolved says ${want}`);
}

/** The scrim has no resolved hex: its $value is an rgba() that must equal its base colour at its alpha. */
function checkScrim(json, mode, token) {
  const { base, alpha } = token.$extensions ?? {};
  const hex = resolveColor(json, mode, base);
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const want = `rgba(${rgb.join(',')},${alpha})`;
  if (token.$value !== want)
    throw new Error(
      `${SOURCE}: semantic.${mode}.color.scrim is ${token.$value}, its base and alpha give ${want}`,
    );
}

const primitiveValue = (value) => {
  const unit = typeof value === 'string' && value.match(/^(-?\d+(?:\.\d+)?)(px|ms)$/);
  return unit ? Number(unit[1]) : value;
};

function primitiveColors(json) {
  const out = {};
  for (const [path, token] of leaves(json.primitive.color)) {
    if (!HEX.test(token.$value))
      throw new Error(`${SOURCE}: primitive.color.${path} is not #RRGGBB`);
    out[path.replace('.', '')] = token.$value;
  }
  return out;
}

function primitives(json) {
  const out = {};
  for (const [group, node] of Object.entries(json.primitive)) {
    if (group === 'color') continue;
    out[group] = Object.fromEntries(
      leaves(node).map(([path, t]) => [path, primitiveValue(t.$value)]),
    );
  }
  return out;
}

function semanticTheme(json, mode) {
  const out = {};
  for (const [path, token] of leaves(json.semantic[mode].color)) {
    if (APPROVED.dropPrefixes.some((prefix) => path.startsWith(prefix))) continue;
    if (path === 'scrim') checkScrim(json, mode, token);
    const approved = APPROVED.semantic[path];
    const hex = resolveColor(json, mode, approved ?? token.$value);
    if (!approved) checkResolved(`semantic.${mode}.color.${path}`, token, hex);
    out[camel(path)] = hex;
  }
  for (const [path, token] of leaves(json.glass[mode].color)) {
    out[camel(`glass.${path}`)] = resolveColor(json, mode, token.$value);
  }
  for (const [key, { solid }] of Object.entries(CHROME_KEYS)) out[key] = out[camel(solid)];
  return out;
}

function glassThemes(json) {
  return Object.fromEntries(
    MODES.map((mode) => [
      `${mode}_glass`,
      Object.fromEntries(
        Object.entries(CHROME_KEYS).map(([key, { glass }]) => [
          key,
          resolveColor(json, mode, json.glass[mode].color[glass].$value),
        ]),
      ),
    ]),
  );
}

/** Blur, saturation, highlight, shadow, noise and the measured worst cases: the non-colour glass values. */
function glassValues(json) {
  return Object.fromEntries(
    MODES.map((mode) => {
      const { color: _colors, measured, ...rest } = json.glass[mode];
      const values = Object.fromEntries(
        leaves(rest).map(([path, t]) => [camel(path), primitiveValue(t.$value)]),
      );
      return [mode, { ...values, measured }];
    }),
  );
}

// tokens.md §11 and F1 requirement 8: light cards get border.subtle plus a soft shadow; dark separates
// cards and sheets by surface step, with no shadows, and only floating overlays (menus, popovers) cast one;
// iOS uses no card shadows in either mode.
function elevation(json) {
  const shadow = (name) => at(json, `primitive.elevation.${name}`).$value;
  return {
    light: { card: shadow('card'), overlay: shadow('overlay'), sheet: shadow('sheet') },
    dark: { card: null, overlay: APPROVED.darkOverlay, sheet: null },
    ios: { card: null },
  };
}

/** Component tokens point at theme keys ($actionBg), so one definition follows light, dark, glass and brand. */
function componentTokens(json, themeKeys) {
  const key = (path) => {
    const name = GLASS_REF_KEY[path] ?? camel(path);
    if (!themeKeys.has(name))
      throw new Error(`${SOURCE}: component token points at missing "${path}"`);
    return `$${name}`;
  };
  const value = (raw) => {
    if (typeof raw !== 'string') return raw;
    const whole = raw.match(/^\{([^}]+)\}$/);
    if (whole && whole[1].startsWith('primitive.'))
      return primitiveValue(at(json, whole[1]).$value);
    if (whole) return key(whole[1]);
    // "{glass.chrome} or {bg.surface}": the chrome key already falls back to the solid value.
    const glass = raw.match(/^\{(glass\.\w+)\} or \{[^}]+\}$/);
    if (glass) return key(glass[1]);
    return primitiveValue(raw.replace(REF, (_, path) => key(path)));
  };
  const walk = (node, prefix) =>
    Object.fromEntries(
      Object.entries(node)
        .filter(([k]) => !k.startsWith('$'))
        .map(([k, v]) => {
          const path = prefix ? `${prefix}.${k}` : k;
          const raw = APPROVED.component[path] ?? v;
          if (raw !== null && typeof raw === 'object') return [k, walk(raw, path)];
          if (typeof raw === 'string' && raw.includes('<name>'))
            return [
              k,
              Object.fromEntries(STATUSES.map((s) => [s, value(raw.replace('<name>', s))])),
            ];
          return [k, value(raw)];
        }),
    );
  return walk(json.component, '');
}

/** The module's source for the parsed token JSON (the file by default; tests pass a broken copy). */
export async function render(json = JSON.parse(readFileSync(`${ROOT}${SOURCE}`, 'utf8'))) {
  const themes = Object.fromEntries(MODES.map((mode) => [mode, semanticTheme(json, mode)]));
  const lightKeys = Object.keys(themes.light).sort().join();
  if (Object.keys(themes.dark).sort().join() !== lightKeys)
    throw new Error(`${SOURCE}: light and dark semantic keys differ`);
  const sections = [
    [
      'primitiveColors',
      primitiveColors(json),
      'Primitives for `tokens.color`: `neutral.700` is `neutral700`.',
    ],
    ['primitives', primitives(json), 'The other primitives; px and ms values are numbers.'],
    [
      'themes',
      { ...themes, ...glassThemes(json) },
      'Semantic keys per theme, flattened (`status.danger.washText` is `statusDangerWashText`). The glass sub-themes override only the chrome keys.',
    ],
    ['glass', glassValues(json), 'Non-colour glass values per mode.'],
    [
      'elevation',
      elevation(json),
      'Shadows per mode; null means no shadow (dark uses surface steps, iOS has no card shadows).',
    ],
    [
      'componentTokens',
      componentTokens(json, new Set(Object.keys(themes.light))),
      'Component tokens, as theme keys or primitive values.',
    ],
  ];
  const body = sections
    .map(
      ([name, data, doc]) =>
        `/** ${doc} */\nexport const ${name} = ${JSON.stringify(data)} as const;`,
    )
    .join('\n\n');
  const source = `// Generated by packages/ui/scripts/generate-tokens.mjs from ${SOURCE}. Do not edit by hand:\n// change the JSON and run \`pnpm --filter @gymos/ui tokens:generate\`.\n\n${body}\n`;
  const options = await prettier.resolveConfig(`${ROOT}${TARGET}`);
  return prettier.format(source, { ...options, filepath: `${ROOT}${TARGET}` });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const next = await render();
  if (process.argv.includes('--check')) {
    if (readFileSync(`${ROOT}${TARGET}`, 'utf8') !== next) {
      console.error(
        `${TARGET} is out of date with ${SOURCE}. Run: pnpm --filter @gymos/ui tokens:generate`,
      );
      process.exit(1);
    }
  } else {
    writeFileSync(`${ROOT}${TARGET}`, next);
    console.log(`Wrote ${TARGET}`);
  }
}
