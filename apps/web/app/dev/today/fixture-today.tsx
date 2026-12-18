import { FullViewportFrame } from '@gymos/app/features/shell/full-viewport-frame';
import { ShellFrame } from '@gymos/app/features/shell/shell-frame';
import { TodayDeckScreen } from '@gymos/app/features/today-deck/today-deck-screen';
import { TodayFixtureFrame } from '@gymos/app/features/today-deck/today-fixture-frame';

type FixtureSearch = Promise<{ fixture?: string | string[] }>;

/** Today drawn from the fixture the URL names; reads `searchParams`, so its page renders it under Suspense. */
export const FixtureToday = async ({ searchParams }: { searchParams: FixtureSearch }) => {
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
