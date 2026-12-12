// Usage: npm run hash-password -- "your password"
// Prints ADMIN_PASSWORD_HASH and ADMIN_PASSWORD_SALT for the Vercel environment.
import crypto from 'crypto';

const password = process.argv[2];
if (!password) {
  console.error('Usage: npm run hash-password -- "your password"');
  process.exit(1);
}
const salt = crypto.randomBytes(16).toString('hex');
const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
console.log(`ADMIN_PASSWORD_HASH=${hash}`);
console.log(`ADMIN_PASSWORD_SALT=${salt}`);
console.log(`SESSION_SECRET=${crypto.randomBytes(32).toString('hex')}`);
