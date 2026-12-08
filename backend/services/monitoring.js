const crypto = require('crypto');

const SENSITIVE_KEY_PATTERN = /password|token|secret|cookie|authorization|apikey|api_key|dsn/i;

function scrubSensitiveFields(value, depth = 0) {
  if (depth > 5 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]');
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => scrubSensitiveFields(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        clean[k] = '[REDACTED]';
      } else {
        clean[k] = scrubSensitiveFields(v, depth + 1);
      }
    }
    return clean;
  }
  return value;
}

function parseSentryDsn(dsn) {
  try {
    const url = new URL(dsn);
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\//, '').split('/')[0];
    if (!publicKey || !projectId) return null;
    return {
      envelopeUrl: `${url.protocol}//${url.host}/api/${projectId}/envelope/`,
      dsnHeader: `Sentry sentry_version=7, sentry_client=hacksync-monitor/1.0, sentry_key=${publicKey}`,
    };
  } catch {
    return null;
  }
}

async function reportErrorToSentry(err, req = null) {
  const dsn = (process.env.SENTRY_DSN || '').trim();
  if (!dsn) return { reported: false, reason: 'SENTRY_DSN is not configured.' };

  const parsed = parseSentryDsn(dsn);
  if (!parsed) return { reported: false, reason: 'Invalid SENTRY_DSN.' };

  const eventId = crypto.randomBytes(16).toString('hex');
  const envelopeHeader = JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() });
  const itemHeader = JSON.stringify({ type: 'event' });
  const eventPayload = JSON.stringify({
    event_id: eventId,
    timestamp: Math.floor(Date.now() / 1000),
    platform: 'node',
    environment: process.env.NODE_ENV || 'development',
    exception: {
      values: [
        {
          type: err?.name || 'Error',
          value: scrubSensitiveFields(err?.message || 'Internal server error'),
        },
      ],
    },
    request: req
      ? {
          method: req.method,
          url: req.originalUrl,
          headers: scrubSensitiveFields(req.headers || {}),
        }
      : undefined,
  });

  try {
    const res = await fetch(parsed.envelopeUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': parsed.dsnHeader,
      },
      body: `${envelopeHeader}\n${itemHeader}\n${eventPayload}`,
    });
    return { reported: res.ok, status: res.status };
  } catch (sendErr) {
    return { reported: false, reason: sendErr.message };
  }
}

module.exports = { scrubSensitiveFields, reportErrorToSentry };
