import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { CalendarFixture } from './calendar-fixture';

// Dev only: the Glass Deck date field and its calendar panel (shared design.md 9.58) on a stand-in for the intake's
// first step, no sign-in, for the side-by-side check with docs/revamp/design/calendar/prototype.html. A production
// build answers 404 here and the head script's gate keeps the path closed there.
const Page = ({ searchParams }: { searchParams: Promise<{ value?: string; error?: string }> }) => {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Suspense fallback={null}>
      <CalendarFixture searchParams={searchParams} />
    </Suspense>
  );
};

export default Page;
