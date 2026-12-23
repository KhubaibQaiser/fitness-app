'use client';

import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { Suspense } from 'react';
import { AppErrorBoundary, ErrorState } from '@gymos/ui';
import { ClientOnly } from '../../../components/client-only';
import { AppScreen } from '../../shell/app-screen';
import { MealInstructionsEditor } from './components/meal-instructions-editor/meal-instructions-editor';
import { MealInstructionsSkeleton } from './components/meal-instructions-skeleton';

/**
 * Coach-scoped Layer-3 narration override editor (ADR-0015 D2). Shows only this coach's own text, never the
 * global prompt or tenant pack. The same tree on web and native: the query suspends to the skeleton, a
 * first-load error reaches the boundary, and Try again resets the query before the boundary. `ClientOnly`
 * keeps the server render and `next build` from running the query (ADR-0028 probe P4).
 */
export const MealInstructionsScreen = () => (
  <QueryErrorResetBoundary>
    {({ reset }) => (
      <AppErrorBoundary
        fallback={(retry) => (
          <AppScreen>
            <ErrorState
              message="Could not load meal instructions."
              retry={() => {
                reset();
                retry();
              }}
            />
          </AppScreen>
        )}
      >
        <ClientOnly fallback={<MealInstructionsSkeleton />}>
          <Suspense fallback={<MealInstructionsSkeleton />}>
            <MealInstructionsEditor />
          </Suspense>
        </ClientOnly>
      </AppErrorBoundary>
    )}
  </QueryErrorResetBoundary>
);
