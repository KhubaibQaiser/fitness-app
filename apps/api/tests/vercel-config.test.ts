import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { functionConfig, outputConfig } from '../scripts/vercel-output.mjs';

const root = path.resolve(import.meta.dirname, '..');

describe('Vercel Build Output config (ADR-0016)', () => {
  it('routes every path to the single function', () => {
    expect(outputConfig().routes).toContainEqual({ src: '/(.*)', dest: '/api' });
  });

  it('has exactly one daily nightly cron (Hobby allows once a day)', () => {
    expect(outputConfig().crons).toEqual([
      { path: '/internal/cron/nightly', schedule: '5 21 * * *' },
    ]);
  });

  it('gives the function enough time to run all four nightly jobs in one invocation', () => {
    expect(functionConfig().maxDuration).toBe(60);
  });

  it('is built by the Vercel project from the bundling script and finds the manifest source', () => {
    const tf = readFileSync(path.resolve(root, '../../infra/paas/vercel.tf'), 'utf8');
    expect(tf).toMatch(/build_command\s*=\s*"node scripts\/build-vercel\.mjs"/);
    expect(readFileSync(path.resolve(root, '../../infra/tenants/pilot.json'), 'utf8')).toContain(
      '{',
    );
  });

  it.each(['web', 'api'])(
    'the %s project deploys only the production branch, never a preview',
    (app) => {
      const file = readFileSync(path.resolve(root, `../${app}/vercel.json`), 'utf8');
      const config = JSON.parse(file) as { git: { deploymentEnabled: unknown } };
      // Vercel matches these with minimatch, and a branch matching several rules deploys if any is true:
      // `**` (every branch, slashes included) is off, and `main` turns production back on. Never the
      // boolean `false`, which would stop production too. An Ignored Build Step would not help: its
      // skipped builds still count against the daily deployment limit.
      expect(config.git.deploymentEnabled).toEqual({ '**': false, main: true });
    },
  );

  it('gives the secret settings of the API to production deployments only', () => {
    const tf = readFileSync(path.resolve(root, '../../infra/paas/vercel.tf'), 'utf8');
    expect(tf).toMatch(
      /for k, v in local\.api_env_secret : \{[^}]*target = \["production"\][^}]*\}/,
    );
  });

  it('turns deployments back on for exactly the branch Terraform names as production', () => {
    const tf = readFileSync(path.resolve(root, '../../infra/paas/variables.tf'), 'utf8');
    // The block runs to the first `}` at the start of a line, so a brace inside its description can't end it early.
    const block = /^variable "git_production_branch" \{\n([\s\S]*?)^\}/m.exec(tf)?.[1];
    expect(block).toMatch(/^\s*default\s*=\s*"main"\s*$/m);
  });
});

describe('optional PostHog project token', () => {
  const read = (file: string) => readFileSync(path.resolve(root, '../..', file), 'utf8');

  it('is a sensitive Terraform variable that defaults to empty', () => {
    const block = /^variable "api_posthog_project_token" \{\n([\s\S]*?)^\}/m.exec(
      read('infra/paas/variables.tf'),
    )?.[1];
    expect(block).toMatch(/^\s*default\s*=\s*""\s*$/m);
    expect(block).toMatch(/^\s*sensitive\s*=\s*true\s*$/m);
  });

  it('reaches the Vercel API as a sensitive setting only when it is not empty', () => {
    expect(read('infra/paas/vercel.tf')).toMatch(
      /api_env_secret = var\.manage_vercel_api \? merge\(\{[^}]*\}, var\.api_posthog_project_token != "" \? \{\s*POSTHOG_PROJECT_TOKEN = var\.api_posthog_project_token\s*\} : \{\}\) : \{\}/,
    );
    expect(read('infra/paas/vercel.tf')).toMatch(
      /for k, v in local\.api_env_secret : \{[^}]*sensitive = true \}/,
    );
  });

  it('reaches the production web build only when it is not empty', () => {
    const block =
      /^resource "vercel_project_environment_variable" "web_posthog_project_token" \{\n([\s\S]*?)^\}/m.exec(
        read('infra/paas/vercel.tf'),
      )?.[1];
    expect(block).toMatch(
      /^\s*count\s*= nonsensitive\(var\.api_posthog_project_token != ""\) \? 1 : 0$/m,
    );
    expect(block).toMatch(/^\s*project_id\s*= vercel_project\.web\.id$/m);
    expect(block).toMatch(/^\s*key\s*= "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"$/m);
    expect(block).toMatch(/^\s*value\s*= var\.api_posthog_project_token$/m);
    expect(block).toMatch(/^\s*target\s*= \["production"\]$/m);
  });

  it('comes from the secret of the same name in the infra workflow', () => {
    expect(read('.github/workflows/infra-paas.yml')).toContain(
      'TF_VAR_api_posthog_project_token: ${{ secrets.POSTHOG_PROJECT_TOKEN }}',
    );
  });

  it('is optional on the VM too', () => {
    expect(read('infra/vm/compose.prod.yml')).toContain(
      'POSTHOG_PROJECT_TOKEN: ${POSTHOG_PROJECT_TOKEN:-}',
    );
  });
});
