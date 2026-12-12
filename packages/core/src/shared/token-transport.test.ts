import { describe, expect, it } from 'vitest';
import { TOKEN_TRANSPORT_BODY, TOKEN_TRANSPORT_HEADER } from './token-transport';

describe('TOKEN_TRANSPORT_HEADER', () => {
  it('is the header native sends, with the value, to get body tokens (ADR-0029 Z1)', () => {
    // The API and the native client both read these; a rename must change both at once.
    expect(TOKEN_TRANSPORT_HEADER).toBe('x-token-transport');
    expect(TOKEN_TRANSPORT_BODY).toBe('body');
  });
});
