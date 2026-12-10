import * as Sentry from '@sentry/react';

const dsn = (import.meta.env.VITE_SENTRY_DSN || '').trim();

if (dsn) {
  const apiUrl = (import.meta.env.VITE_API_URL || '').trim();
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration(),
    ],
    tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
    tracePropagationTargets: [
      /^\//,
      ...(apiUrl && /^https?:\/\//.test(apiUrl) ? [apiUrl.replace(/\/api\/?$/, '')] : []),
    ],
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    enableLogs: true,
  });
}
