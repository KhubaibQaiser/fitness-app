'use client';

import { Fragment } from 'react';
import { GlassLink, Text, XStack } from '@gymos/ui';
import { AppLink } from '../../app-link/app-link';
import { ClientName } from '../../client-name';
import type { Crumb } from '../../route-map';

/**
 * Breadcrumbs in the glass top bar from the second level (O71): underlined `fg.primary` links with a
 * 44 px hit area (F3); the last level is plain text with `aria-current="page"`.
 */
export const ShellBreadcrumbs = ({ crumbs, clientId }: { crumbs: Crumb[]; clientId: string }) => (
  <XStack role="navigation" aria-label="Breadcrumbs" alignItems="center" gap="1" minWidth={0}>
    {crumbs.map((crumb, i) => {
      const last = i === crumbs.length - 1;
      const label = crumb.label ?? (
        <ClientName clientId={clientId} {...(last ? { current: true } : {})} />
      );
      return (
        <Fragment key={crumb.href}>
          {i > 0 ? (
            <Text color="fgSecondary" aria-hidden>
              /
            </Text>
          ) : null}
          {last ? (
            crumb.label === null ? (
              label
            ) : (
              <Text color="fgPrimary" fontWeight="600" numberOfLines={1} aria-current="page">
                {label}
              </Text>
            )
          ) : (
            <AppLink href={crumb.href} className="gymos-nav-link">
              <XStack minHeight={44} alignItems="center" paddingHorizontal="1">
                <GlassLink numberOfLines={1}>{label}</GlassLink>
              </XStack>
            </AppLink>
          )}
        </Fragment>
      );
    })}
  </XStack>
);
