import { checkCredentials, createToken, loginCookie } from '../lib/auth.js';
import { send, body, withErrors } from '../lib/http.js';

export default withErrors(async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  const { username, password } = body(req);
  if (!username || !password) return send(res, 400, { error: 'Enter your username and password.' });

  const user = checkCredentials(username, password);
  if (!user) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return send(res, 401, { error: 'Incorrect username or password.' });
  }

  res.setHeader('Set-Cookie', loginCookie(createToken({ username: user.username, role: 'admin' })));
  return send(res, 200, { user: { username: user.username } });
});
