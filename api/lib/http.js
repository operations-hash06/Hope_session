import { ConfigError } from './auth.js';
import { StoreNotConfiguredError } from './store.js';

export function send(res, status, data) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(data);
}

export function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return {};
}

/** Wraps a handler so configuration and unexpected errors become clean JSON responses. */
export function withErrors(handler) {
  return async (req, res) => {
    try {
      return await handler(req, res);
    } catch (err) {
      if (err instanceof StoreNotConfiguredError || err instanceof ConfigError) {
        return send(res, 503, { error: err.message, code: 'not_configured' });
      }
      console.error('[api]', err);
      return send(res, 500, { error: 'Something went wrong on the server. Please try again.' });
    }
  };
}

export function baseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const proto = req.headers['x-forwarded-proto'] || (String(host).startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}
