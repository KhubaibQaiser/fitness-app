import { CalendarFixtureField } from './calendar-fixture-field';

type FixtureSearch = Promise<{ value?: string; error?: string }>;

/** Reads the fixture's state from the address: `?value=1994-03-12`, `?error=1`. */
export const CalendarFixture = async ({ searchParams }: { searchParams: FixtureSearch }) => {
  const { value, error } = await searchParams;
  return <CalendarFixtureField initial={value ?? ''} missing={error === '1'} />;
};
