// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { gdInertClaim } from './gd-inert';

const host = (parent?: HTMLElement) => {
  const node = document.createElement('div');
  node.inert = false;
  parent?.appendChild(node);
  return node;
};

let body: HTMLElement;
let shell: HTMLElement;
let dock: HTMLElement;
let appRoot: HTMLElement;
beforeEach(() => {
  body = host();
  appRoot = host(body);
  shell = host(appRoot);
  dock = host(appRoot);
});

describe('everything behind the sheet is inert while it is open (9.6, 12; Clients 9.3)', () => {
  it('makes every sibling along the path to the body inert, and not the sheet or its ancestors', () => {
    const sheet = host(body);
    gdInertClaim(sheet, body);
    expect([appRoot.inert, sheet.inert]).toEqual([true, false]);
    const nested = host(shell);
    const inNested = host(nested);
    const other = host(nested);
    gdInertClaim(inNested, appRoot);
    expect([other.inert, dock.inert, nested.inert, shell.inert]).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
  it('leaves a live region beside the page alone, so it can still speak', () => {
    const live = host(body);
    live.setAttribute('aria-live', 'polite');
    const release = gdInertClaim(host(body), body);
    expect([appRoot.inert, live.inert]).toEqual([true, false]);
    release();
    expect([appRoot.inert, live.inert]).toEqual([false, false]);
  });
  it('keeps property behavior for SVG siblings', () => {
    const svg = body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    const sheet = host(body);
    const release = gdInertClaim(sheet, body);
    expect(Reflect.get(svg, 'inert')).toBe(true);
    release();
    expect(Reflect.get(svg, 'inert')).toBeUndefined();
  });

  it('restores them on release', () => {
    const sheet = host(body);
    const release = gdInertClaim(sheet, body);
    release();
    expect(appRoot.inert).toBe(false);
  });
  it('releasing twice does nothing the second time', () => {
    const sheet = host(body);
    const release = gdInertClaim(sheet, body);
    release();
    appRoot.inert = true; // something else set it after
    release();
    expect(appRoot.inert).toBe(true);
  });
  it('does not clear an inert that something else set', () => {
    appRoot.inert = true;
    const sheet = host(body);
    gdInertClaim(sheet, body)();
    expect(appRoot.inert).toBe(true);
  });
  it('two sheets do not clobber each other: the page stays inert until the last one closes, in either order', () => {
    const a = host(body);
    const b = host(body);
    const releaseA = gdInertClaim(a, body);
    const releaseB = gdInertClaim(b, body);
    expect(a.inert).toBe(true); // b is above a
    releaseA();
    expect([appRoot.inert, a.inert, b.inert]).toEqual([true, true, false]);
    releaseB();
    expect([appRoot.inert, a.inert, b.inert]).toEqual([false, false, false]);
    const releaseC = gdInertClaim(a, body);
    const releaseD = gdInertClaim(b, body);
    releaseD();
    expect([appRoot.inert, a.inert]).toEqual([true, false]);
    releaseC();
    expect(appRoot.inert).toBe(false);
  });
});
