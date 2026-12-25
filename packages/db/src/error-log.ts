import { DrizzleQueryError } from 'drizzle-orm';

export type ErrorNameAndCode = { name: string; code?: string };

export const nameAndCode = (error: unknown): ErrorNameAndCode =>
  error instanceof Error
    ? {
        name: error.name === 'Error' ? error.constructor.name : error.name,
        ...('code' in error && typeof error.code === 'string' ? { code: error.code } : {}),
      }
    : { name: typeof error };

const insideOf = (error: unknown): unknown[] => {
  if (!(error instanceof Error)) return [];
  const group: unknown[] = 'errors' in error && Array.isArray(error.errors) ? error.errors : [];
  return [error.cause, ...group];
};

export const errorChain = (error: unknown): unknown[] => {
  const chain = new Set([error]);
  for (const current of chain) {
    for (const inner of insideOf(current)) {
      if (inner !== undefined && inner !== null) chain.add(inner);
    }
  }
  return [...chain];
};

const SCHEMA_FIELDS = ['table_name', 'constraint_name', 'routine'] as const;

export const withQueryAndSchemaNames = (error: unknown) => ({
  ...nameAndCode(error),
  ...(error instanceof DrizzleQueryError ? { query: error.query } : {}),
  ...(error instanceof Error
    ? Object.fromEntries(
        Object.entries(error).filter(
          ([key, value]) =>
            SCHEMA_FIELDS.some((field) => field === key) && typeof value === 'string',
        ),
      )
    : {}),
});

const mayHoldValues = (error: unknown): boolean =>
  error instanceof DrizzleQueryError ||
  (error instanceof Error &&
    ('severity' in error ||
      'query' in error ||
      'hostname' in error ||
      'address' in error ||
      nameAndCode(error).code === 'ERR_INVALID_URL'));

export const errorForLog = (error: unknown): unknown => {
  const chain = errorChain(error);
  return chain.some(mayHoldValues) ? { errors: chain.map(withQueryAndSchemaNames) } : error;
};
