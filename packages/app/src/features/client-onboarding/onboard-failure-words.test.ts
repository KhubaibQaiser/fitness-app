import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { onboardFailureWords } from './onboard-failure-words';

describe('what the last step says when the client was not saved', () => {
  it("shows the field's own text when the server names one", () => {
    const detail = 'client.intake.signedAt: Must be at most 24 hours ahead and at most 1 year ago';
    const error = new ApiError(
      422,
      'VALIDATION_FAILED',
      'Request validation failed',
      detail,
      undefined,
      undefined,
      [
        {
          pointer: '#/client/intake/signedAt',
          detail: 'Must be at most 24 hours ahead and at most 1 year ago',
        },
      ],
    );
    expect(onboardFailureWords(error)).toBe(detail);
  });

  it.each([
    new ApiError(500, 'INTERNAL', 'Something went wrong on our side'),
    new TypeError('Failed to fetch'),
  ])('keeps the words of any other failure', (error) => {
    expect(onboardFailureWords(error)).toBe(error.message);
  });
});
