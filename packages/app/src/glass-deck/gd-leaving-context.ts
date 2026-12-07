'use client';

import { createContext, useContext } from 'react';

/**
 * True inside the old content of a panel exchange on native (9.10). That content is a second live tree for
 * 100 ms, so the parts in it skip what must belong to the live one only: forwarding refs, shaking, arriving,
 * haptics. On the web the old content is a static copy and this stays false.
 */
export const GdLeavingContext = createContext(false);

export const useGdLeaving = (): boolean => useContext(GdLeavingContext);
