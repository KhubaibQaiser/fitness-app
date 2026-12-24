import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { CalendarFixture } from './calendar-fixture';

const Page = ({ searchParams }: { searchParams: Promise<{ value?: string; error?: string }> }) => {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Suspense fallback={null}>
      <CalendarFixture searchParams={searchParams} />
    </Suspense>
  );
};

export default Page;
