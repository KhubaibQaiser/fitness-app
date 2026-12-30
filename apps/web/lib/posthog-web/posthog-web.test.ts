import { beforeEach, describe, expect, it, vi } from 'vitest';

const posthog = vi.hoisted(() => ({
  init: vi.fn<(token: string, options: { before_send: (event: unknown) => unknown }) => void>(),
  captureException: vi.fn(),
}));
vi.mock('posthog-js/dist/module.slim', () => ({ default: posthog }));
vi.mock('posthog-js/dist/extension-bundles', () => ({ ErrorTrackingExtensions: {} }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('starting browser reports', () => {
  it.each([undefined, ''])('starts nothing without a token (%j)', async (token) => {
    const { startPostHog, reportWebError } = await import('./posthog-web');
    startPostHog(token);
    reportWebError(new TypeError('x'));
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.captureException).not.toHaveBeenCalled();
  });

  it('starts with nothing stored and nothing automatic', async () => {
    const { startPostHog, reportWebError } = await import('./posthog-web');
    startPostHog('phc_made_up_for_tests');
    expect(posthog.init).toHaveBeenCalledOnce();
    expect(posthog.init).toHaveBeenCalledWith(
      'phc_made_up_for_tests',
      expect.objectContaining({
        api_host: 'https://us.i.posthog.com',
        persistence: 'memory',
        person_profiles: 'never',
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        advanced_disable_flags: true,
        disable_external_dependency_loading: true,
        capture_exceptions: {
          capture_unhandled_errors: true,
          capture_unhandled_rejections: true,
          capture_console_errors: false,
        },
      }),
    );
    const options = posthog.init.mock.calls[0]?.[1];
    vi.stubGlobal('window', { location: { pathname: '/clients/zubaida-testwala' } });
    expect(options?.before_send({ uuid: 'u', event: '$pageview', properties: {} })).toBeNull();
    expect(
      options?.before_send({ uuid: 'u', event: '$exception', properties: { $current_url: 'x' } }),
    ).toHaveProperty('properties.route', '/clients/:id');
    const error = new TypeError('x');
    reportWebError(error);
    expect(posthog.captureException).toHaveBeenCalledWith(error);
  });
});
