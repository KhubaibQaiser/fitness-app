// @ts-check
import { fileURLToPath } from 'node:url';
import outerkit from 'eslint-config-outerkit';
import prettierConfig from 'eslint-config-prettier';
import boundaries from 'eslint-plugin-boundaries';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * Boundary policy helper: `from` element type → allowed dependency element types.
 * eslint-plugin-boundaries v7 entity-selector syntax.
 */
const policy = (from, allowedTypes) => ({
  from: { element: { type: from } },
  allow: allowedTypes.map((type) => ({ to: { element: { type } } })),
});

/**
 * Physical direction props break right-to-left layouts (F2). Covers JSX props, including Tamagui's
 * ml/mr/pl/pr shorthands, and object keys (styles, styled() variants, layout objects). The shorthand
 * names are JSX-only, so the shorthand table that defines them stays legal. Tamagui's l and r shorthands
 * are left out: `r` is also an SVG circle's radius. textAlign values are outside
 * the rule; Q3's RTL smoke checks text alignment.
 */
const PHYSICAL =
  'marginLeft|marginRight|paddingLeft|paddingRight|left|right|borderLeft.*|borderRight.*|border(Top|Bottom)(Left|Right)Radius';
const PHYSICAL_MESSAGE =
  'Physical direction prop: use the logical one (marginStart, paddingEnd, start, end, borderInlineStartWidth and its Style, borderTopStartRadius) so layouts mirror right to left.';
// One spelling for logical borders: borderInlineStart/End, which Tamagui 3.3.3 maps to React Native's
// borderStart/End on native. On web Tamagui writes the solid edge style only for the physical widths, not
// the logical inline ones (native's fixStyles adds it), so web needs the style named.
const LOGICAL_BORDER_MESSAGE =
  'Use borderInlineStartWidth/Style/Color or borderInlineEndWidth/Style/Color, and name the Style: on web Tamagui adds a solid edge only for physical widths, so a logical edge draws no border without it.';
const physicalDirection = [
  {
    selector: 'JSXAttribute > JSXIdentifier.name[name=/^border(Start|End)(Width|Color|Style)$/]',
    message: LOGICAL_BORDER_MESSAGE,
  },
  {
    selector: 'Property > Identifier.key[name=/^border(Start|End)(Width|Color|Style)$/]',
    message: LOGICAL_BORDER_MESSAGE,
  },
  {
    selector: `JSXAttribute > JSXIdentifier.name[name=/^(${PHYSICAL}|ml|mr|pl|pr)$/]`,
    message: PHYSICAL_MESSAGE,
  },
  { selector: `Property > Identifier.key[name=/^(${PHYSICAL})$/]`, message: PHYSICAL_MESSAGE },
  { selector: `Property > Literal.key[value=/^(${PHYSICAL})$/]`, message: PHYSICAL_MESSAGE },
];

/** Import bans for all of packages/app (feature-code block below). */
const appImportBans = [
  {
    name: 'react-native',
    importNames: ['Platform'],
    message: 'Zero Platform.OS in feature code — use packages/platform façades.',
  },
  {
    name: 'msw',
    message: 'Hand-written mocks are banned — use generated handlers from @gymos/contracts.',
  },
];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/',
      '**/dist/',
      '**/.next/',
      '**/.expo/',
      '**/.turbo/',
      '**/.vercel/',
      '**/coverage/',
      'packages/contracts/generated/',
      '**/*.d.ts',
      'apps/web/e2e/',
      '**/playwright.config.ts',
      '.agents/',
      'docs/architecture/',
    ],
  },

  // Type-aware strict linting for all TS/TSX source.
  {
    files: ['**/*.{ts,tsx}'],
    extends: [...tseslint.configs.strictTypeChecked, ...tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-unnecessary-condition': [
        'error',
        { allowConstantLoopConditions: true },
      ],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },

  // Module boundary enforcement — the modular-monolith discipline (build fails on violation).
  {
    files: ['apps/**/*.{ts,tsx}', 'packages/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      // Match element patterns against repo-relative paths even when ESLint runs from a package folder
      // (per-package `lint` through turbo); without it every file falls outside the elements.
      'boundaries/root-path': import.meta.dirname,
      'boundaries/include': ['apps/**/*', 'packages/**/*'],
      // Pre-declared for alignment phases P2–P4 (docs/alignment-initiative.md; packages/charts, i18n,
      // app-client, app-admin, and client/admin app shells do not exist yet).
      // Remove an entry here only when its phase is explicitly descoped, not
      // when the package is simply not built yet.
      'boundaries/elements': [
        { type: 'core', pattern: 'packages/core' },
        { type: 'contracts', pattern: 'packages/contracts' },
        { type: 'db', pattern: 'packages/db' },
        { type: 'ai', pattern: 'packages/ai' },
        { type: 'modules', pattern: 'packages/modules' },
        { type: 'i18n', pattern: 'packages/i18n' },
        { type: 'ui', pattern: 'packages/ui' },
        { type: 'charts', pattern: 'packages/charts' },
        { type: 'platform', pattern: 'packages/platform' },
        { type: 'app', pattern: 'packages/app' },
        { type: 'app-client', pattern: 'packages/app-client' },
        { type: 'app-admin', pattern: 'packages/app-admin' },
        { type: 'app-web', pattern: 'apps/web' },
        { type: 'app-web-client', pattern: 'apps/web-client' },
        { type: 'app-web-admin', pattern: 'apps/web-admin' },
        { type: 'app-api', pattern: 'apps/api' },
        { type: 'app-worker', pattern: 'apps/worker' },
        { type: 'app-mobile', pattern: 'apps/mobile' },
        { type: 'app-mobile-client', pattern: 'apps/mobile-client' },
        { type: 'app-mobile-admin', pattern: 'apps/mobile-admin' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            policy('core', ['core']),
            policy('contracts', ['contracts', 'core']),
            policy('db', ['db', 'core']),
            policy('ai', ['ai', 'core', 'contracts']),
            policy('modules', ['modules', 'core', 'db', 'contracts', 'ai']),
            policy('i18n', ['i18n']),
            policy('ui', ['ui', 'core']),
            policy('charts', ['charts', 'ui', 'core']),
            policy('platform', ['platform', 'ui', 'core']),
            policy('app', ['app', 'ui', 'charts', 'platform', 'contracts', 'core', 'i18n']),
            policy('app-client', [
              'app-client',
              'ui',
              'charts',
              'platform',
              'contracts',
              'core',
              'i18n',
            ]),
            policy('app-admin', [
              'app-admin',
              'ui',
              'charts',
              'platform',
              'contracts',
              'core',
              'i18n',
            ]),
            policy('app-web', ['app', 'ui', 'core', 'i18n', 'platform']),
            policy('app-web-client', ['app-client', 'ui', 'core', 'i18n', 'platform']),
            policy('app-web-admin', ['app-admin', 'ui', 'core', 'i18n', 'platform']),
            policy('app-mobile', ['app', 'ui', 'core', 'i18n', 'platform']),
            policy('app-mobile-client', ['app-client', 'ui', 'core', 'i18n', 'platform']),
            policy('app-mobile-admin', ['app-admin', 'ui', 'core', 'i18n', 'platform']),
            policy('app-api', ['modules', 'db', 'core', 'contracts', 'ai']),
            policy('app-worker', ['modules', 'db', 'core', 'contracts', 'ai']),
          ],
        },
      ],
    },
  },

  // Shared code must never touch browser storage directly (platform façade only).
  {
    files: ['packages/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: 'Use the packages/platform storage façade.' },
        { name: 'sessionStorage', message: 'Use the packages/platform storage façade.' },
      ],
    },
  },

  // Feature-code bans: no Platform.OS, no raw fetch, no raw <div>, no hand-written mocks.
  {
    files: ['packages/app/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { paths: appImportBans }],
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.name='fetch']",
          message: 'Raw fetch is banned in features — use the generated API client.',
        },
        {
          selector: "JSXOpeningElement[name.name='div']",
          message: 'Raw <div> is banned in packages/app — use RN primitives via @gymos/ui.',
        },
        ...physicalDirection,
      ],
    },
  },

  // Navigation goes through the app's router and link, which tag F4's route transition type (ADR-0028, O362).
  // ESLint keeps one `no-restricted-imports` per file, so this block repeats the bans above.
  {
    files: ['packages/app/src/features/**/*.{ts,tsx}'],
    ignores: [
      'packages/app/src/features/shell/use-app-router*.ts',
      'packages/app/src/features/shell/app-link*.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            ...appImportBans,
            ...['solito/navigation', 'solito/router', 'next/navigation', 'next/router'].map(
              (name) => ({
                name,
                importNames: ['useRouter'],
                message:
                  'Use useAppRouter (features/shell/use-app-router): it tags the route transition.',
              }),
            ),
            ...['solito/link', 'next/link'].map((name) => ({
              name,
              message:
                'Use AppLink (features/shell/app-link) or lib/link: they tag the route transition.',
            })),
          ],
        },
      ],
    },
  },

  // RTL-ready (F2): logical direction props only in shared UI. packages/app gets the same selectors in
  // its block above, because a second no-restricted-syntax entry for the same files would replace it.
  {
    files: ['packages/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...physicalDirection],
    },
  },

  // Persistence paths: Luxon only, no raw Date construction.
  {
    files: ['packages/db/**/*.ts', 'packages/modules/**/*.ts'],
    ignores: ['**/*.test.ts', '**/__tests__/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date']",
          message: 'Use Luxon (DateTime) — raw Date is banned in persistence paths.',
        },
      ],
    },
  },

  ...outerkit({
    files: [
      'packages/app/src/components/body-fat-estimate/**',
      'packages/app/src/components/client-only.test.tsx',
      'packages/app/src/components/client-only.tsx',
      'packages/app/src/components/route-error.test.tsx',
      'packages/app/src/components/route-error.tsx',
      'packages/app/src/components/route-fallback.test.tsx',
      'packages/app/src/components/route-fallback.tsx',
      'packages/app/src/components/use-in-browser.ts',
      'packages/app/src/components/use-route-retry.ts',
      'packages/app/src/features/account/account-meal-well.tsx',
      'packages/app/src/features/account/meal-row-return.ts',
      'packages/app/src/features/account/use-account-meal-row.test.tsx',
      'packages/app/src/features/account/use-account-meal-row.ts',
      'packages/app/src/features/account/account-password-field.tsx',
      'packages/app/src/features/account/account-password-sheet.tsx',
      'packages/app/src/features/account/account-password.test.ts',
      'packages/app/src/features/account/account-password.ts',
      'packages/app/src/features/account/use-account-password.ts',
      'packages/app/src/features/account/account-copy.test.ts',
      'packages/app/src/features/account/account-copy.ts',
      'packages/app/src/features/account/account-device-well.tsx',
      'packages/app/src/features/account/account-error-line.tsx',
      'packages/app/src/features/account/account-failed-saves.ts',
      'packages/app/src/features/account/account-profile-well.tsx',
      'packages/app/src/features/account/account-setting-row.tsx',
      'packages/app/src/features/account/account-units-well.tsx',
      'packages/app/src/features/account/account-who.tsx',
      'packages/app/src/features/account/unit-save-queue.test.ts',
      'packages/app/src/features/account/unit-save-queue.ts',
      'packages/app/src/features/account/use-account-deck.ts',
      'packages/app/src/features/account/use-account-toast-rows.ts',
      'packages/app/src/features/account/use-has-left.ts',
      'packages/app/src/features/auth/human-check/**',
      'packages/app/src/features/auth/remember-email/**',
      'packages/app/src/features/client-birth-date/**',
      'packages/app/src/features/client-journey/**',
      'packages/app/src/features/dietary-deck/**',
      'packages/app/src/features/goal-deck/**',
      'packages/app/src/features/guides-deck/**',
      'packages/app/src/features/handoff/**',
      'packages/app/src/features/intake-deck/intake-drafts/**',
      'packages/app/src/features/meal-composition/**',
      'packages/app/src/features/plan-deck/plan-deck-results.test.ts',
      'packages/app/src/features/plan-deck/plan-deck-results.ts',
      'packages/app/src/features/plan-deck/plan-deck-side.test.tsx',
      'packages/app/src/features/plan-deck/plan-deck-side.tsx',
      'packages/app/src/features/plan-deck/plan-deck-version-meals.tsx',
      'packages/app/src/features/plan-deck/plan-deck-version-row.tsx',
      'packages/app/src/features/plan-deck/plan-deck-version-sheet.test.tsx',
      'packages/app/src/features/plan-deck/plan-deck-version-sheet.tsx',
      'packages/app/src/features/plan-deck/plan-deck-version.test.ts',
      'packages/app/src/features/plan-deck/plan-deck-version.ts',
      'packages/app/src/features/plan-deck/use-plan-deck-results.ts',
      'packages/app/src/features/plan-deck/use-plan-deck-version.test.ts',
      'packages/app/src/features/plan-deck/use-plan-deck-version.ts',
      'packages/app/src/features/shell/command-palette/**',
      'packages/app/src/features/today-deck/today-deck-copy.ts',
      'packages/app/src/features/today-deck/today-deck-data.test.ts',
      'packages/app/src/features/today-deck/today-deck-data.ts',
      'packages/app/src/features/today-deck/today-deck-drag.test.ts',
      'packages/app/src/features/today-deck/today-deck-drag.ts',
      'packages/app/src/features/today-deck/today-deck-queue.test.ts',
      'packages/app/src/features/today-deck/today-deck-queue.ts',
      'packages/app/src/features/today-deck/today-motion-style.native.ts',
      'packages/app/src/features/today-deck/today-motion-style.ts',
      'packages/app/src/features/today-deck/today-native-frames.test.ts',
      'packages/app/src/features/today-deck/today-native-frames.ts',
      'packages/app/src/features/today-deck/today-note-html.test.ts',
      'packages/app/src/features/today-deck/today-note-html.ts',
      'packages/app/src/features/today-deck/today-note-props.ts',
      'packages/app/src/features/today-deck/today-note-web-css.ts',
      'packages/app/src/features/today-deck/today-note.native.tsx',
      'packages/app/src/features/today-deck/today-note.tsx',
      'packages/app/src/features/today-deck/today-notes-line.native.tsx',
      'packages/app/src/features/today-deck/today-notes-line.tsx',
      'packages/app/src/features/today-deck/today-token-moves.test.ts',
      'packages/app/src/features/today-deck/today-token-moves.ts',
      'packages/app/src/features/today-deck/today-view-handle.ts',
      'packages/app/src/features/vitals-form/**',
      'packages/app/src/glass-deck/gd-failure-line/**',
      'packages/app/src/glass-deck/gd-out-of-date/gd-out-of-date-css.ts',
      'packages/app/src/glass-deck/gd-out-of-date/gd-out-of-date.tsx',
      'packages/app/src/glass-deck/gd-out-of-date/use-focus-in-part.ts',
      'packages/app/src/glass-deck/gd-out-of-date/use-out-of-date.ts',
      'packages/app/src/lib/activity-levels.test.ts',
      'packages/app/src/lib/activity-levels.ts',
      'packages/app/src/lib/format/dates.test.ts',
      'packages/app/src/lib/format/dates.ts',
      'packages/app/src/lib/format/pace.test.ts',
      'packages/app/src/lib/format/pace.ts',
      'packages/app/src/lib/format/status.test.ts',
      'packages/app/src/lib/format/status.ts',
      'packages/app/src/lib/goal-pace.test.ts',
      'packages/app/src/lib/goal-pace.ts',
      'packages/app/src/lib/goal-preview.test.ts',
      'packages/app/src/lib/goal-preview.ts',
      'packages/app/src/lib/goal-test-fixtures.ts',
      'packages/platform/src/blur-android-state.android.ts',
      'packages/platform/src/blur-demo-backdrop.tsx',
      'packages/platform/src/blur-demo-chrome.tsx',
      'packages/platform/src/blur-demo-overlay.tsx',
      'packages/platform/src/blur-demo-state.ts',
      'packages/platform/src/blur-demo.tsx',
      'packages/platform/src/blur-ios-material.ts',
      'packages/platform/src/blur-look.ts',
      'packages/platform/src/blur-provider.tsx',
      'packages/platform/src/blur-solid.test.ts',
      'packages/platform/src/blur-solid.tsx',
      'packages/platform/src/blur-surface.android.test.ts',
      'packages/platform/src/blur-surface.android.tsx',
      'packages/platform/src/blur-surface.ios.test.ts',
      'packages/platform/src/blur-surface.ios.tsx',
      'packages/platform/src/blur-surface.test.ts',
      'packages/platform/src/blur-surface.tsx',
      'packages/platform/src/blur-target-context.ts',
      'packages/platform/src/blur-target.android.tsx',
      'packages/platform/src/blur-target.test.ts',
      'packages/platform/src/blur-target.tsx',
      'packages/platform/src/blur-test-mocks.ts',
      'packages/platform/src/download-blob.native.test.ts',
      'packages/platform/src/download-blob.native.ts',
      'packages/platform/src/download-blob.ts',
      'packages/platform/src/glass-deck-look.ts',
      'packages/platform/src/glass-deck-surface-types.ts',
      'packages/platform/src/glass-deck-surface.android.test.ts',
      'packages/platform/src/glass-deck-surface.android.tsx',
      'packages/platform/src/glass-deck-surface.ios.tsx',
      'packages/platform/src/glass-deck-surface.tsx',
      'packages/platform/src/glass-mode.native.ts',
      'packages/platform/src/haptics-map.ts',
      'packages/platform/src/haptics.native.ts',
      'packages/platform/src/haptics.test.ts',
      'packages/platform/src/haptics.ts',
      'packages/platform/src/is-web.native.ts',
      'packages/platform/src/is-web.ts',
      'packages/platform/src/reduce-transparency-store.ts',
      'packages/platform/src/reduce-transparency.native.test.ts',
      'packages/platform/src/reduce-transparency.native.ts',
      'packages/platform/src/reduce-transparency.ts',
      'packages/platform/src/theme-mode-hooks/**',
      'packages/platform/src/sidebar-compact-store.test.ts',
      'packages/platform/src/sidebar-compact-store.ts',
      'packages/platform/src/use-debounced-value.test.ts',
      'packages/platform/src/use-debounced-value.ts',
      'packages/ui/src/components/avatar/**',
      'packages/ui/src/components/calendar-deck/**',
      'packages/ui/src/components/card/**',
      'packages/ui/src/components/data-table/**',
      'packages/ui/src/components/focus-chain.test.ts',
      'packages/ui/src/components/focus-chain.ts',
      'packages/ui/src/components/focus-trap.test.ts',
      'packages/ui/src/components/focus-trap.ts',
      'packages/ui/src/glass-deck/color-mix.ts',
      'packages/ui/src/glass-deck/kind-lights.test.ts',
      'packages/ui/src/glass-deck/kind-lights.ts',
      'packages/ui/src/glass-deck/sky-hour-store.test.ts',
      'packages/ui/src/glass-deck/sky-hour-store.ts',
      'packages/ui/src/glass-deck/sky-maths.test.ts',
      'packages/ui/src/glass-deck/sky-maths.ts',
      'packages/ui/src/glass-deck/sky-web-css.test.ts',
      'packages/ui/src/glass-deck/sky-web-css.ts',
      'packages/ui/src/glass-deck/sky.tsx',
      'packages/ui/src/components/grams-stepper/**',
      'packages/ui/src/components/key-press.test.ts',
      'packages/ui/src/components/key-press.ts',
      'packages/ui/src/components/keyboard-map.test.ts',
      'packages/ui/src/components/keyboard-map.ts',
      'packages/ui/src/components/pace-slider-math.test.ts',
      'packages/ui/src/components/pace-slider-math.ts',
      'packages/ui/src/components/pace-slider.tsx',
      'packages/ui/src/components/use-native-confirm.ts',
      'packages/ui/src/components/use-native-signature.native.ts',
      'packages/ui/src/components/use-pace-slider.ts',
      'packages/ui/src/components/use-signature-canvas.ts',
      'packages/ui/src/components/weave-line/**',
      'packages/ui/src/fonts/**',
      'packages/ui/src/glass-deck/doc-tables.ts',
      'packages/ui/src/glass-deck/gd-chart-axes.tsx',
      'packages/ui/src/glass-deck/gd-chart-layers.tsx',
      'packages/ui/src/glass-deck/gd-chart-maths.test.ts',
      'packages/ui/src/glass-deck/gd-chart-maths.ts',
      'packages/ui/src/glass-deck/gd-chart-model-layers.tsx',
      'packages/ui/src/glass-deck/gd-chart-model.test.ts',
      'packages/ui/src/glass-deck/gd-chart-model.ts',
      'packages/ui/src/glass-deck/gd-chart-note.tsx',
      'packages/ui/src/glass-deck/gd-chart-visit-marks.tsx',
      'packages/ui/src/glass-deck/gd-chart-weave-threads.tsx',
      'packages/ui/src/glass-deck/gd-chart-weave.test.ts',
      'packages/ui/src/glass-deck/gd-chart-weave.ts',
      'packages/ui/src/glass-deck/gd-svg-paint.native.ts',
      'packages/ui/src/glass-deck/gd-svg-paint.ts',
      'packages/ui/src/glass-deck/gd-tooltip-props.ts',
      'packages/ui/src/glass-deck/gd-tooltip.native.tsx',
      'packages/ui/src/glass-deck/gd-tooltip.test.ts',
      'packages/ui/src/glass-deck/gd-tooltip.tsx',
      'packages/ui/src/glass-deck/gd-waiting-row.native.tsx',
      'packages/ui/src/glass-deck/gd-waiting-row.tsx',
      'packages/ui/src/glass-deck/gd-weigh-in-chart.tsx',
      'packages/ui/src/glass-deck/type-doc.test.ts',
      'packages/ui/src/glass-deck/type-roles.ts',
      'packages/ui/src/glass-deck/type.test.ts',
      'packages/ui/src/glass-deck/use-gd-chart-axes.ts',
      'packages/ui/src/glass-deck/use-gd-chart-draw.ts',
      'packages/ui/src/glass-deck/use-gd-weave-paths.ts',
      'packages/ui/src/glass-deck/use-sky-hour.ts',
      'packages/ui/src/glass-deck/colors.test.ts',
      'packages/ui/src/glass-deck/colors.ts',
      'packages/ui/src/glass-deck/font-family.native.ts',
      'packages/ui/src/glass-deck/font-family.ts',
      'packages/ui/src/glass-deck/glass-deck-vars-style.tsx',
      'packages/ui/src/glass-deck/glass-spec.test.ts',
      'packages/ui/src/glass-deck/glass-spec.ts',
      'packages/ui/src/glass-deck/glass-tuning.test.ts',
      'packages/ui/src/glass-deck/glass-web-css.ts',
      'packages/ui/src/glass-deck/gradient-line.test.ts',
      'packages/ui/src/glass-deck/gradient-line.ts',
      'packages/ui/src/glass-deck/mode.ts',
      'packages/ui/src/glass-deck/native-styles.ts',
      'packages/ui/src/glass-deck/radii.ts',
      'packages/ui/src/glass-deck/recipe-styles.ts',
      'packages/ui/src/glass-deck/shadows.ts',
      'packages/ui/src/glass-deck/spacing.ts',
      'packages/ui/src/glass-deck/text-style.ts',
      'packages/ui/src/glass-deck/tokens.test.ts',
      'packages/ui/src/glass-deck/tuning.ts',
      'packages/ui/src/glass-deck/use-glass-deck-mode.ts',
      'packages/ui/src/glass-deck/web-vars.ts',
      'packages/ui/src/glass/**',
      'packages/ui/src/illustrations/**',
      'packages/ui/src/motion/**',
      'packages/ui/src/theme/**',
      'packages/ui/src/components/weight-chart-layout.test.ts',
      'packages/ui/src/components/weight-chart-layout.ts',
      'packages/ui/src/components/weight-chart-path.test.ts',
      'packages/ui/src/components/weight-chart-path.ts',
    ],
    tailwind: false,
  }),
  ...outerkit({
    files: [
      'apps/web/app/not-found.tsx',
      'apps/web/app/(coach)/not-found.tsx',
      'apps/web/app/(coach)/(viewport)/\\[...missing\\]/page.tsx',
      'apps/web/app/(coach)/(viewport)/\\[...missing\\]/loading.tsx',
      'apps/web/app/(coach)/(viewport)/tools/**',
      'apps/web/app/(coach)/(viewport)/notifications/**',
      'apps/web/app/(coach)/(viewport)/clients/**',
      'apps/web/app/(coach)/(viewport)/(today)/**',
      'apps/web/app/(coach)/(viewport)/settings/(account)/**',
      'apps/web/app/(coach)/(viewport)/settings/meal-planner/**',
      'apps/web/app/(coach)/layout.tsx',
      'apps/web/app/(coach)/(viewport)/layout.tsx',
      'apps/web/app/(coach)/(panel)/layout.tsx',
      'apps/web/app/(coach)/(panel)/settings/nutrition/page.tsx',
      'apps/web/app/(coach)/dock-prefetch.tsx',
      'apps/web/app/(public)/**',
      'apps/web/components/auth-layer.tsx',
      'apps/web/components/auth-layer-screen.tsx',
      'apps/web/components/use-auth-layer.ts',
      'apps/web/components/client-gate.tsx',
      'apps/web/components/client-gate.test.tsx',
      'apps/web/components/use-client-gone.ts',
      'apps/web/components/brand-splash.tsx',
      'apps/web/components/tenant-brand-sync.tsx',
      'apps/web/components/tenant-brand-sync.test.tsx',
      'apps/web/components/use-tenant-brand-sync.ts',
      'apps/web/lib/splash-scene.test.ts',
      'apps/web/lib/dock-prefetch.ts',
      'apps/web/lib/dock-prefetch.test.ts',
      'apps/web/components/signature-canvas.test.tsx',
      'apps/web/components/gd-chart-draw.test.tsx',
      'apps/web/components/gd-sky-hour.test.tsx',
      'apps/web/components/gd-sky-web-style.test.tsx',
      'apps/web/components/data-table-row-press.test.tsx',
      'apps/web/components/pace-slider-lifecycle.test.tsx',
    ],
    framework: 'next',
    tailwind: false,
  }),
  ...defineConfig({
    basePath: 'apps/mobile',
    extends: outerkit({
      files: [
        'app/(coach)/(today)/**',
        'src/navigation-theme/**',
        'src/use-font-gate.ts',
        'src/__tests__/mobile-providers.test.tsx',
        'src/param-id.ts',
        'src/__tests__/param-id.test.ts',
        'src/__tests__/native-signature.test.tsx',
        'src/expo-go-launch-path.ts',
        'src/__tests__/expo-go-launch-path.test.ts',
      ],
      framework: 'expo',
      root: fileURLToPath(new URL('./apps/mobile/', import.meta.url)),
      tailwind: false,
    }),
  }),
  prettierConfig,
);
