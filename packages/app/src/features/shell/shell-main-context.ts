'use client';

import { createContext, type Dispatch, type SetStateAction } from 'react';

export const ShellMainContext = createContext<Dispatch<SetStateAction<string | undefined>> | null>(
  null,
);
