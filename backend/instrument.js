require('dotenv').config();
const Sentry = require('@sentry/node');
const { scrubSensitiveFields } = require('./services/monitoring');

const dsn = (process.env.SENTRY_DSN || '').trim();

if (dsn && process.env.NODE_ENV !== 'test') {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || 'development',
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    enableLogs: true,
    beforeSend(event) {
      if (event.request?.headers) {
        event.request.headers = scrubSensitiveFields(event.request.headers);
      }
      if (event.request?.data) {
        event.request.data = scrubSensitiveFields(event.request.data);
      }
      return event;
    },
  });
}

module.exports = Sentry;
