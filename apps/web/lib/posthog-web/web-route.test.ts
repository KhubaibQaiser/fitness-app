import { describe, expect, it } from 'vitest';
import { webRoute } from './web-route';

const ID = '01a2a408-fb28-709e-a4cb-e02dca5c0557';

describe('the route a browser report names', () => {
  it('masks every part of a path that holds a digit', () => {
    expect(webRoute(`/clients/${ID}/plan`)).toBe('/clients/:id/plan');
    expect(webRoute(`/clients/${ID}/check-ins/${ID}`)).toBe('/clients/:id/check-ins/:id');
    expect(webRoute('/clients')).toBe('/clients');
    expect(webRoute('/')).toBe('/');
  });
});
