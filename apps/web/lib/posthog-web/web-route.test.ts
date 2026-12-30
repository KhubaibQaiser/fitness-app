import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { webRoute } from './web-route';

const ID = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const APP = join(import.meta.dirname, '../../app');

const pages = readdirSync(APP, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('/page.tsx') && !file.startsWith('dev/'))
  .map((file) => file.split('/').filter((part) => !/^\(|^page\.tsx$|^\[\.\.\./.test(part)));

describe('the route a browser report names', () => {
  it('masks an id and keeps the names of the pages', () => {
    expect(webRoute(`/clients/${ID}/plan`)).toBe('/clients/:id/plan');
    expect(webRoute(`/clients/${ID}/check-ins/${ID}`)).toBe('/clients/:id/check-ins/:id');
    expect(webRoute('/clients')).toBe('/clients');
    expect(webRoute('/')).toBe('/');
  });

  it('masks a name typed into an address that has no page', () => {
    expect(webRoute('/clients/zubaida-testwala')).toBe('/clients/:id');
    expect(webRoute('/login/zubaida%40example.com')).toBe('/login/:id');
  });

  it('knows every page of the app', () => {
    expect(pages.length).toBeGreaterThan(15);
    for (const parts of pages) {
      const path = `/${parts.map((part) => (part.startsWith('[') ? ID : part)).join('/')}`;
      const route = `/${parts.map((part) => (part.startsWith('[') ? ':id' : part)).join('/')}`;
      expect(webRoute(path)).toBe(route);
    }
  });
});
