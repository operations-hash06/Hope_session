import { logoutCookie } from '../lib/auth.js';
import { send } from '../lib/http.js';

export default async function handler(req, res) {
  res.setHeader('Set-Cookie', logoutCookie());
  return send(res, 200, { ok: true });
}
