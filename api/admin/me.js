import { getAdmin } from '../lib/auth.js';
import { storageMode } from '../lib/store.js';
import { send } from '../lib/http.js';

export default async function handler(req, res) {
  const admin = getAdmin(req);
  if (!admin) return send(res, 401, { authenticated: false });
  return send(res, 200, { authenticated: true, user: { username: admin.username }, storage: storageMode() });
}
