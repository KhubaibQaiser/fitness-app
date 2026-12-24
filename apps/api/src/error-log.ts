import { DrizzleQueryError } from 'drizzle-orm';

export type ErrorNameAndCode = { name: string; code?: string };

export const nameAndCode = (error: unknown): ErrorNameAndCode =>
  error instanceof Error
    ? {
        name: error.name === 'Error' ? error.constructor.name : error.name,
        ...('code' in error && typeof error.code === 'string' ? { code: error.code } : {}),
      }
    : { name: typeof error };

export const errorChain = (error: unknown): unknown[] => {
  const chain: unknown[] = [];
  let current: unknown = error;
  while (current !== undefined && current !== null && !chain.includes(current)) {
    chain.push(current);
    current = current instanceof Error ? current.cause : undefined;
  }
  return chain;
};

const mayHoldQueryValues = (error: unknown): boolean =>
  error instanceof DrizzleQueryError ||
  (error instanceof Error && ('severity' in error || 'query' in error));

const withQueryText = (error: unknown) => ({
  ...nameAndCode(error),
  ...(error instanceof DrizzleQueryError ? { query: error.query } : {}),
});

export const errorForLog = (error: unknown): unknown => {
  const chain = errorChain(error);
  return chain.some(mayHoldQueryValues) ? { errors: chain.map(withQueryText) } : error;
};
