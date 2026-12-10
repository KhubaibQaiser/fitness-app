import { notFound } from 'next/navigation';
import { FullViewportFrame } from '@gymos/app/features/shell/full-viewport-frame';
import { ShellFrame } from '@gymos/app/features/shell/shell-frame';
import { TodayDeckScreen } from '@gymos/app/features/today-deck/today-deck-screen';
import { TodayFixtureFrame } from '@gymos/app/features/today-deck/today-fixture-frame';

// Dev only: Glass Deck Today from a named fixture, no sign-in (PR 8 pass 5). A production build answers 404
// here, the sign-in proxy keeps the path gated there, and the fixture itself throws outside development.
const Page = async ({
  searchParams,
}: {
  searchParams: Promise<{ fixture?: string | string[] }>;
}) => {
  if (process.env.NODE_ENV === 'production') notFound();
  const { fixture } = await searchParams;
  if (typeof fixture !== 'string') throw new Error('/dev/today needs one ?fixture=<name>');
  return (
    <ShellFrame current="/">
      <FullViewportFrame>
        <TodayFixtureFrame name={fixture}>
          <TodayDeckScreen />
        </TodayFixtureFrame>
      </FullViewportFrame>
    </ShellFrame>
  );
};

export default Page;
