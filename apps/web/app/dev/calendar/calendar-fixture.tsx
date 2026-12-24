import { CalendarFixtureField } from './calendar-fixture-field';

type FixtureSearch = Promise<{ value?: string; error?: string }>;

export const CalendarFixture = async ({ searchParams }: { searchParams: FixtureSearch }) => {
  const { value, error } = await searchParams;
  return <CalendarFixtureField initial={value ?? ''} missing={error === '1'} />;
};
