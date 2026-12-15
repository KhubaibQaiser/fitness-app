'use client';

import { View as Box } from 'tamagui';
import { GlassDeckSky } from '@gymos/ui';
import { useInBrowser } from '../../components/use-in-browser';
import { ClientsScreenBrowser } from './clients-screen-browser';

/**
 * Glass Deck Clients (docs/revamp/design/clients/design.md), the roster column: the veiled sky, the column, the
 * full-screen note of a first run or a failed load, and one live region. The navigation is the shell's
 * (`ShellFrame`). Full viewport. Desktop: a client's page opens beside the column (`openId`); with none open,
 * "No client selected" sits in the page's box (owner, 2026-12-10). Phone: the page opens over the faded column,
 * growing out of the tapped row (owner, 2026-12-11).
 */
export const ClientsScreen = ({ openId = null }: { openId?: string | null }) => {
  const inBrowser = useInBrowser();
  return (
    <Box className="gd-cl" style={{ flex: 1, minHeight: '100%' as never, overflow: 'hidden' }}>
      <GlassDeckSky veil />
      {inBrowser ? <ClientsScreenBrowser openId={openId} /> : null}
    </Box>
  );
};
