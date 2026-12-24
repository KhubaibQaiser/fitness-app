import { beforeEach, describe, expect, it, vi } from 'vitest';

const kept = vi.hoisted(() => new Map<string, string>());
vi.mock('@gymos/platform', () => ({
  storage: {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  },
}));

beforeEach(() => kept.clear());

describe('the remembered email on this device (ADR-0031, 5)', () => {
  it('keeps the email and nothing else, under its own key', async () => {
    const { keepRememberedEmail, readRememberedEmail } = await import('./remembered-email');
    expect(readRememberedEmail()).toBe('');
    keepRememberedEmail('coach@example.com');
    expect([...kept]).toEqual([['gymos.rememberedEmail', 'coach@example.com']]);
    expect(readRememberedEmail()).toBe('coach@example.com');
  });
  it('removes the key when there is no email to keep', async () => {
    const { keepRememberedEmail } = await import('./remembered-email');
    keepRememberedEmail('coach@example.com');
    keepRememberedEmail('');
    expect(kept.size).toBe(0);
  });
  it('is web only: the phone app keeps and reads nothing', async () => {
    const { keepRememberedEmail, readRememberedEmail } = await import('./remembered-email.native');
    keepRememberedEmail('coach@example.com');
    expect(kept.size).toBe(0);
    expect(readRememberedEmail()).toBe('');
  });
});
