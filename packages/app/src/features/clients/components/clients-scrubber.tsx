'use client';

import { GdScrubber } from '../../../glass-deck/gd-scrubber/gd-scrubber';
import type { ClientsScreenModel } from '../use-clients-screen';
import { useClientsScrubber } from '../use-clients-scrubber';

/** The roster's scrubber (design.md 5.10), in the column and outside the scroller. */
export const ClientsScrubber = ({ m }: { m: ClientsScreenModel }) => (
  <GdScrubber {...useClientsScrubber(m)} />
);
