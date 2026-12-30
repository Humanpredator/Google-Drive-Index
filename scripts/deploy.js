#!/usr/bin/env node
/**
 * Deploys the Worker from source.
 *
 *   Usually: keeps the settings your Worker already has (from "npm run login" or the Cloudflare dashboard).
 *   On a Worker that isn't set up yet, adds a placeholder secret for every missing setting. The site then
 *   shows a setup page until they are replaced. This is what happens on a first deploy from Git.
 *   With a .dev.vars file on your computer: uploads its values as Worker secrets.
 */
const { randomBytes } = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT, PLACEHOLDER, args, wrangler, connect, closeQuestions, existingNames } = require('./cloudflare');

const FILE = path.join(ROOT, '.dev.vars');

function placeholders() {
  const existing = existingNames();
  if (!existing) {
    console.log('Could not read the settings of the live Worker, so no placeholders were added.');
    return {};
  }
  if (existing.has('REFRESH_TOKEN')) return {}; // already set up
  const key = () => randomBytes(32).toString('hex');
  const all = {
    CLIENT_ID: PLACEHOLDER, CLIENT_SECRET: PLACEHOLDER, REFRESH_TOKEN: PLACEHOLDER, DRIVE_ID: PLACEHOLDER,
    ENABLE_LOGIN: 'false', ADMIN_PASSWORD: PLACEHOLDER, CRYPTO_BASE_KEY: key(), HMAC_BASE_KEY: key(),
  };
  return Object.fromEntries(Object.entries(all).filter(([k]) => !existing.has(k)));
}

function localValues() {
  const values = {};
  for (const line of fs.readFileSync(FILE, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^#]*))/);
    const value = m && (m[2] ?? m[3] ?? m[4] ?? '').trim();
    if (value && value !== PLACEHOLDER && m[1] !== 'GDI_ENV') values[m[1]] = value;
  }
  const missing = ['CLIENT_ID', 'CLIENT_SECRET', 'REFRESH_TOKEN', 'DRIVE_ID'].filter(k => !values[k]);
  if (missing.length) {
    console.error(`\n.dev.vars is missing ${missing.join(', ')}.${missing.includes('REFRESH_TOKEN') ? ' Run "npm run login" to get the refresh token.' : ''}\n`);
    process.exit(1);
  }
  return values;
}

async function main() {
  const local = fs.existsSync(FILE) && !process.env.WORKERS_CI;
  const values = local && localValues();
  await connect();
  closeQuestions();
  const secrets = values || placeholders();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gdi-'));
  let status = 1;
  try {
    const file = path.join(dir, 'secrets.json'); // JSON, so "$" in a password is kept as typed
    fs.writeFileSync(file, JSON.stringify(secrets), { mode: 0o600 });
    const extra = Object.keys(secrets).length ? ['--secrets-file', file] : [];
    status = wrangler(['deploy', ...args, ...extra], 'inherit').status ?? 1;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const added = Object.keys(secrets).filter(k => secrets[k] === PLACEHOLDER);
  if (!status && added.length) {
    console.log(`\nAdded placeholder secrets: ${added.join(', ')}\nTo fill them in, run "npm run login" on your computer, or open your Worker in the Cloudflare dashboard,\ngo to Settings > Variables and Secrets, and replace them. Your site shows what is still missing until you do.\n`);
  }
  process.exit(status);
}
main();
