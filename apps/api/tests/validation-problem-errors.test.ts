import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Db } from '@gymos/db';
import { tenantManifestSchema } from '@gymos/modules/tenancy';
import { buildApp } from '../src/app';
import { validationProblem } from '../src/problems';

/** RFC 9457 section 3: a validation problem names each failing field in an `errors` extension member. */

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
const app = buildApp({
  db: {} as unknown as Db,
  manifest,
  env: { JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough', AI_MODE: 'fallback' },
});

describe('validationProblem', () => {
  it('adds one JSON-pointer error per issue and keeps the joined detail', () => {
    const p = validationProblem([
      { path: ['clientId'], message: 'Invalid UUID' },
      { path: ['vitals', 0, 'weightKg'], message: 'Too small' },
    ]);
    expect(p.errors).toEqual([
      { pointer: '#/clientId', detail: 'Invalid UUID' },
      { pointer: '#/vitals/0/weightKg', detail: 'Too small' },
    ]);
    expect(p.detail).toBe('clientId: Invalid UUID; vitals.0.weightKg: Too small');
  });

  it('escapes "~" and "/" in a key (RFC 6901) and points at the root for an empty path', () => {
    expect(
      validationProblem([
        { path: ['a/b', 'c~d'], message: 'x' },
        { path: [], message: 'y' },
      ]).errors,
    ).toEqual([
      { pointer: '#/a~1b/c~0d', detail: 'x' },
      { pointer: '#', detail: 'y' },
    ]);
  });
});

describe('the Problem schema', () => {
  it('documents errors as an optional array on the Problem schema', () => {
    const doc = app.getOpenAPI31Document({
      openapi: '3.1.0',
      info: { title: 'GymOS Pilot API', version: '1.0.0' },
    });
    const problem = doc.components?.schemas?.Problem as
      { properties?: Record<string, { type?: string }>; required?: string[] } | undefined;
    expect(problem?.properties?.errors?.type).toBe('array');
    expect(problem?.required).not.toContain('errors');
  });
});
