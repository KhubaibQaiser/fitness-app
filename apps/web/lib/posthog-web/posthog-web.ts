import { ErrorTrackingExtensions } from 'posthog-js/dist/extension-bundles';
import posthog from 'posthog-js/dist/module.slim';
import { cleanWebEvent } from './clean-web-event';

let isStarted = false;

export const startPostHog = (token: string | undefined): void => {
  if (!token) return;
  posthog.init(token, {
    api_host: 'https://eu.i.posthog.com',
    defaults: '2026-08-30',
    extensionClasses: { ...ErrorTrackingExtensions },
    persistence: 'memory',
    person_profiles: 'never',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    rageclick: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_web_experiments: true,
    advanced_disable_flags: true,
    disable_external_dependency_loading: true,
    disable_compression: true,
    save_referrer: false,
    save_campaign_params: false,
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false,
    },
    before_send: (event) => cleanWebEvent(event, window.location.pathname),
  });
  isStarted = true;
};

export const reportWebError = (error: unknown): void => {
  if (isStarted) posthog.captureException(error);
};
