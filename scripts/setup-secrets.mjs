// One-time setup of the secret environment variables on Vercel.
//
// Usage (from the project folder, after `npx vercel login` and `npx supabase login`):
//   npm run setup-secrets -- <supabase-project-ref>
//
// It asks for the practitioner username and password, hashes the password, makes a random
// SESSION_SECRET, reads the Supabase service-role key from the Supabase CLI, and saves all of
// them to the linked Vercel project (Production). No secret is printed or written to disk.

import crypto from 'crypto';
import readline from 'readline';
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERCEL = ['--yes', 'vercel@latest'];
const SUPABASE = ['--yes', 'supabase@latest'];
const TARGET = 'production';

// Runs `npx <args>`. Windows needs a shell to start npx, so the command goes in as one string;
// every argument here is a fixed word or the validated project ref, and secrets only travel on stdin.
function run(args, { input } = {}) {
  return spawnSync(['npx', ...args].join(' '), { cwd: ROOT, shell: true, input, encoding: 'utf8' });
}

function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    rl._writeToOutput = (s) => {
      if (!muted) rl.output.write(s);
      else if (s.includes('\n')) rl.output.write('\n');
    };
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
    muted = hidden;
  });
}

const ref = (process.argv[2] || '').trim();
if (!/^[a-z0-9]{20}$/.test(ref)) {
  fail('Give the Supabase project ref (20 letters/digits), e.g.  npm run setup-secrets -- abcdefghijklmnopqrst');
}

console.log('Checking the Vercel and Supabase sign-ins…');
if (run([...VERCEL, 'whoami']).status !== 0) fail('Vercel CLI is not signed in. Run: npx vercel login');
const keysOut = run([...SUPABASE, 'projects', 'api-keys', '--project-ref', ref, '-o', 'json']);
if (keysOut.status !== 0) fail(`Could not read the API keys of Supabase project ${ref}. Run: npx supabase login`);

let serviceKey = '';
try {
  const keys = JSON.parse(keysOut.stdout);
  const pick = keys.find((k) => k.name === 'service_role') || keys.find((k) => k.type === 'secret');
  serviceKey = pick?.api_key || '';
} catch {
  // handled below
}
if (!serviceKey) fail('No service_role key found for that Supabase project.');

const username = (await ask('Practitioner username [admin]: ')).trim() || 'admin';
let password = '';
for (;;) {
  password = await ask('Practitioner password (min 10 characters): ', { hidden: true });
  if (password.length < 10) {
    console.log('  Too short — use at least 10 characters.');
    continue;
  }
  const again = await ask('Type it again: ', { hidden: true });
  if (again === password) break;
  console.log('  The two passwords did not match. Try again.');
}

const salt = crypto.randomBytes(16).toString('hex');
const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');

const vars = [
  ['SUPABASE_URL', `https://${ref}.supabase.co`, false],
  ['SUPABASE_SERVICE_ROLE_KEY', serviceKey, true],
  ['ADMIN_USERNAME', username, false],
  ['ADMIN_PASSWORD_HASH', hash, true],
  ['ADMIN_PASSWORD_SALT', salt, true],
  ['SESSION_SECRET', crypto.randomBytes(32).toString('hex'), true]
];

console.log(`\nSaving ${vars.length} variables to Vercel (${TARGET})…`);
for (const [name, value, sensitive] of vars) {
  // --force replaces an older value of the same variable; the value goes in on stdin, never as an argument.
  const res = run(
    [...VERCEL, 'env', 'add', name, '--environment', TARGET, '--force', sensitive ? '--sensitive' : '--no-sensitive'],
    { input: value }
  );
  if (res.status !== 0) {
    const out = `${res.stdout || ''}\n${res.stderr || ''}`;
    const reason = out.match(/"message":\s*"([^"]+)"/)?.[1] || out.trim().split('\n').filter(Boolean).slice(-2).join(' ');
    fail(`Could not save ${name}: ${reason}`);
  }
  console.log(`  ✓ ${name}`);
}

console.log('\nDone. The new values take effect on the next deployment — tell Claude to redeploy.');
