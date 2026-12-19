import { describe, expect, it, vi } from 'vitest';
import { GD_DOCK_ITEMS } from '../../glass-deck/gd-dock-items';
import {
  COACH_TABS,
  coachDockAwayMotion,
  coachTabFadeMs,
  coachTabStack,
  onCanvasPanel,
} from './coach-shell';

// The kit's tokens as they stand, without its React Native parts.
vi.mock('@gymos/ui', () => ({
  motion: { duration: { base: 220, reducedFade: 120 } },
  GD_DOCK: { phone: { height: 64 } },
  GD_MS: { move: 240, reduced: 120 },
  gdDockBadge: () => null,
  gdInboxName: () => 'Inbox',
}));

describe('the native coach shell (O409)', () => {
  it('has one tab stack per dock item, in the dock order, the Inbox its own', () => {
    expect(COACH_TABS.map((tab) => tab.href)).toEqual(GD_DOCK_ITEMS.map((item) => item.id));
    expect(COACH_TABS.map((tab) => tab.stack)).toEqual([
      '(today)',
      '(clients)',
      '(inbox)',
      '(tools)',
      '(account)',
    ]);
  });

  it.each([
    ['/', '(today)'],
    ['/clients', '(clients)'],
    ['/clients/c1', '(clients)'],
    ['/clients/c1/check-in', '(clients)'],
    ['/notifications', '(inbox)'],
    ['/tools/meals', '(tools)'],
    ['/settings/nutrition', '(account)'],
    ['/nowhere', '(today)'],
  ])('opens %s in %s', (path, stack) => {
    expect(coachTabStack(path)).toBe(stack);
  });

  it('puts every screen but Glass Deck Today on the canvas panel (9.33)', () => {
    expect(COACH_TABS.filter((tab) => onCanvasPanel(tab.stack)).map((tab) => tab.stack)).toEqual([
      '(clients)',
      '(inbox)',
      '(tools)',
      '(account)',
    ]);
  });

  it('crossfades a dock switch over 220 ms, 120 ms under reduced motion (motion.md 4.2)', () => {
    expect(coachTabFadeMs(false)).toBe(220);
    expect(coachTabFadeMs(true)).toBe(120);
  });

  it('sends the dock away below the bottom edge, and only fades it under reduced motion', () => {
    expect(coachDockAwayMotion(false)).toEqual({ translateY: 104, leaveMs: 180, fadeInMs: 240 });
    expect(coachDockAwayMotion(true)).toEqual({ translateY: 0, leaveMs: 120, fadeInMs: 120 });
  });
});
