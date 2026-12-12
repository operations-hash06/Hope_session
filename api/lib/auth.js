import crypto from 'crypto';

// Practitioner (admin) authentication.
// Same credential scheme as the main HOPE site (PBKDF2-SHA512, 100k iterations),
// but with no default passwords: on Vercel, login works only once the env vars are set.

const COOKIE_NAME = 'hope_session_admin';
const TTL_SECONDS = 60 * 60 * 12; // 12 hours
const IS_HOSTED = Boolean(process.env.VERCEL);

// Local development only (never on Vercel): admin / hope-dev
const DEV_USERNAME = 'admin';
const DEV_PASSWORD = 'hope-dev';
const DEV_SECRET = 'hope-session-local-dev-secret';

export class ConfigError extends Error {}

function sessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (IS_HOSTED) throw new ConfigError('SESSION_SECRET is not configured on the server.');
  return DEV_SECRET;
}

export function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(String(password), s, 100000, 64, 'sha512').toString('hex');
  return { hash, salt: s };
}

function safeEqualHex(a, b) {
  try {
    const ab = Buffer.from(a, 'hex');
    const bb = Buffer.from(b, 'hex');
    return ab.length === bb.length && ab.length > 0 && crypto.timingSafeEqual(ab, bb);
  } catch {
    return false;
  }
}

function safeEqualText(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Returns { username } on success, null on bad credentials. Throws ConfigError when login is not set up. */
export function checkCredentials(username, password) {
  const user = String(username || '').trim();
  const pass = String(password || '');
  const envUser = (process.env.ADMIN_USERNAME || '').trim();
  const envHash = process.env.ADMIN_PASSWORD_HASH;
  const envSalt = process.env.ADMIN_PASSWORD_SALT;
  const envPlain = process.env.ADMIN_PASSWORD;

  if (envUser && (envHash || envPlain)) {
    if (user.toLowerCase() !== envUser.toLowerCase()) return null;
    if (envHash && envSalt) {
      return safeEqualHex(hashPassword(pass, envSalt).hash, envHash) ? { username: envUser } : null;
    }
    return safeEqualText(pass, envPlain) ? { username: envUser } : null;
  }

  if (IS_HOSTED) {
    throw new ConfigError('Practitioner login is not configured. Set ADMIN_USERNAME and ADMIN_PASSWORD_HASH / ADMIN_PASSWORD_SALT.');
  }
  return user.toLowerCase() === DEV_USERNAME && pass === DEV_PASSWORD ? { username: DEV_USERNAME } : null;
}

export function createToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp: now + TTL_SECONDS })).toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSecret()).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  let expected;
  try {
    expected = crypto.createHmac('sha256', sessionSecret()).update(`${header}.${body}`).digest('base64url');
  } catch {
    return null;
  }
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '')
    .split(';')
    .forEach((part) => {
      const idx = part.indexOf('=');
      if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    });
  return out;
}

export function getAdmin(req) {
  const session = verifyToken(parseCookies(req)[COOKIE_NAME]);
  return session && session.username ? session : null;
}

export function loginCookie(token) {
  const flags = [`${COOKIE_NAME}=${encodeURIComponent(token)}`, 'Path=/', `Max-Age=${TTL_SECONDS}`, 'HttpOnly', 'SameSite=Lax'];
  if (IS_HOSTED) flags.push('Secure');
  return flags.join('; ');
}

export function logoutCookie() {
  const flags = [`${COOKIE_NAME}=`, 'Path=/', 'Max-Age=0', 'HttpOnly', 'SameSite=Lax'];
  if (IS_HOSTED) flags.push('Secure');
  return flags.join('; ');
}

export function newClientToken() {
  return crypto.randomBytes(18).toString('base64url'); // 24 url-safe chars, 144 bits
}
