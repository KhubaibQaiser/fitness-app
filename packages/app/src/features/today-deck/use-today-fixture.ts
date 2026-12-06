'use client';

import { useMemo } from 'react';
import { todayFixture } from './today-fixtures';

/** The named fixture, built once per name; throws outside a development or test build (fail closed). */
export const useTodayFixture = (name: string) =>
  useMemo(() => todayFixture(name, process.env.NODE_ENV, new Date()), [name]);
