type FixtureRecord = Record<string, unknown>;

function isFixtureRecord(value: unknown): value is FixtureRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function fixtureRecord(value: unknown): FixtureRecord {
  if (!isFixtureRecord(value)) throw new Error('Expected a Plan fixture object');
  return value;
}

export function fixtureRecords(value: unknown): FixtureRecord[] {
  if (!Array.isArray(value) || !value.every(isFixtureRecord))
    throw new Error('Expected a list of Plan fixture objects');
  return value;
}

export function parsePlanAnswers(source: string): Record<string, FixtureRecord> {
  const parsed: unknown = JSON.parse(source);
  const answers: Record<string, FixtureRecord> = {};
  for (const [path, answer] of Object.entries(fixtureRecord(parsed))) {
    answers[path] = fixtureRecord(answer);
  }
  return answers;
}
