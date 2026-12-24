import { beforeEach, describe, expect, it } from 'vitest';
import { gdInertClaim } from './gd-inert';

/** A node with a parent and children, and the `inert` flag, as far as the walk needs. */
class Node {
  inert = false;
  children: Node[] = [];
  live = false;
  constructor(public parent: Node | null = null) {
    parent?.children.push(this);
  }
  matches(selector: string) {
    return selector === '[aria-live]' && this.live;
  }
  get parentElement() {
    return this.parent;
  }
}
let body: Node;
let shell: Node;
let dock: Node;
let appRoot: Node;
beforeEach(() => {
  body = new Node();
  appRoot = new Node(body);
  shell = new Node(appRoot);
  dock = new Node(appRoot);
});
const host = (at: Node) => new Node(at);
const asEl = (n: Node) => n as unknown as HTMLElement;

describe('everything behind the sheet is inert while it is open (9.6, 12; Clients 9.3)', () => {
  it('makes every sibling along the path to the body inert, and not the sheet or its ancestors', () => {
    const sheet = host(body);
    gdInertClaim(asEl(sheet), asEl(body));
    expect([appRoot.inert, sheet.inert]).toEqual([true, false]);
    const nested = new Node(shell);
    const inNested = host(nested);
    const other = new Node(nested);
    gdInertClaim(asEl(inNested), asEl(appRoot));
    expect([other.inert, dock.inert, nested.inert, shell.inert]).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
  it('leaves a live region beside the page alone, so it can still speak', () => {
    const live = host(body);
    live.live = true;
    const release = gdInertClaim(asEl(host(body)), asEl(body));
    expect([appRoot.inert, live.inert]).toEqual([true, false]);
    release();
    expect([appRoot.inert, live.inert]).toEqual([false, false]);
  });
  it('restores them on release', () => {
    const sheet = host(body);
    const release = gdInertClaim(asEl(sheet), asEl(body));
    release();
    expect(appRoot.inert).toBe(false);
  });
  it('releasing twice does nothing the second time', () => {
    const sheet = host(body);
    const release = gdInertClaim(asEl(sheet), asEl(body));
    release();
    appRoot.inert = true; // something else set it after
    release();
    expect(appRoot.inert).toBe(true);
  });
  it('does not clear an inert that something else set', () => {
    appRoot.inert = true;
    const sheet = host(body);
    gdInertClaim(asEl(sheet), asEl(body))();
    expect(appRoot.inert).toBe(true);
  });
  it('two sheets do not clobber each other: the page stays inert until the last one closes, in either order', () => {
    const a = host(body);
    const b = host(body);
    const releaseA = gdInertClaim(asEl(a), asEl(body));
    const releaseB = gdInertClaim(asEl(b), asEl(body));
    expect(a.inert).toBe(true); // b is above a
    releaseA();
    expect([appRoot.inert, a.inert, b.inert]).toEqual([true, true, false]);
    releaseB();
    expect([appRoot.inert, a.inert, b.inert]).toEqual([false, false, false]);
    const releaseC = gdInertClaim(asEl(a), asEl(body));
    const releaseD = gdInertClaim(asEl(b), asEl(body));
    releaseD();
    expect([appRoot.inert, a.inert]).toEqual([true, false]);
    releaseC();
    expect(appRoot.inert).toBe(false);
  });
});
