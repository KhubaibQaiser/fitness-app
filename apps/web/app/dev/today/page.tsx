import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { FixtureToday } from './fixture-today';

// Dev only: Glass Deck Today from a named fixture, no sign-in (PR 8 pass 5). A production build answers 404
// here, the sign-in proxy keeps the path gated there, and the fixture itself throws outside development.
// The `searchParams` read sits under Suspense, so the static prerender never waits on it (ADR-0028 W4).
const Page = ({ searchParams }: { searchParams: Promise<{ fixture?: string | string[] }> }) => {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Suspense fallback={null}>
      <FixtureToday searchParams={searchParams} />
    </Suspense>
  );
};

export default Page;
