#!/usr/bin/env node
/**
 * Asks for your Google OAuth client and drive, signs in to Google in your browser, and stores the result as
 * secrets on your Cloudflare Worker. Nothing is written to this folder.
 *
 * If you made a .dev.vars file (git-ignored, for "npm run dev"), its values are offered as answers and the
 * result is saved there instead; "npm run deploy" uploads it.
 * Never prints the client secret, the token or the keys.
 */
const { createHash, randomBytes } = require('crypto');
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { ROOT, PLACEHOLDER, stop, ask, closeQuestions, connect, existingNames, uploadSecrets } = require('./cloudflare');

const FILE = path.join(ROOT, '.dev.vars');
const API = 'https://www.googleapis.com/drive/v3';
const local = fs.existsSync(FILE);

const get = name => {
  const value = local && (fs.readFileSync(FILE, 'utf8').match(new RegExp(`^${name}=["']?([^"'\\r\\n]*)`, 'm')) || [])[1] || '';
  return value === PLACEHOLDER ? '' : value;
};
function set(name, value) {
  const text = fs.readFileSync(FILE, 'utf8');
  const line = `${name}="${String(value).replace(/["$\\\r\n]/g, '')}"`;
  const re = new RegExp(`^${name}=.*$`, 'm');
  fs.writeFileSync(FILE, re.test(text) ? text.replace(re, () => line) : text.replace(/\n*$/, '\n') + line + '\n', { mode: 0o600 });
}

let client_id;
let client_secret;
let drive_id; // empty: keep what the Worker has
let existing = new Set();

async function askFor(label, saved, valid, help, hidden) { // `saved` is used when the answer is empty
  for (;;) {
    const answer = await ask(`${label}${saved && saved !== 'root' ? ' (Enter to keep the saved one)' : ''}: `, hidden) || saved;
    if (valid(answer)) return answer;
    console.log('  ' + help);
  }
}
// Accepts an ID or the address of a folder.
const driveId = text => (text.match(/\/folders\/([\w-]+)/) || text.match(/[?&]id=([\w-]+)/) || [])[1] || text;

async function questions() {
  console.log('Use an OAuth client of type "Desktop app" from Google Cloud Console.\n');
  client_id = await askFor('Client ID', get('CLIENT_ID'), v => /^[\w-]+\.apps\.googleusercontent\.com$/.test(v), 'It ends with .apps.googleusercontent.com');
  client_secret = await askFor('Client secret (hidden)', get('CLIENT_SECRET'), v => /^\S+$/.test(v), 'Paste the client secret, then press Enter.', true);
  const keep = !local && existing.has('DRIVE_ID');
  const hint = keep ? ' (Enter to keep the current one)' : /^(root)?$/.test(get('DRIVE_ID')) ? ' (Enter for all of My Drive)' : '';
  drive_id = driveId(await askFor(`Drive or folder ID, or its address${hint}`, get('DRIVE_ID') || (keep ? '' : 'root'),
    v => (keep && !v) || /^(root|[\w-]{10,})$/.test(driveId(v)), 'Paste the address of the folder in Google Drive, or type root.'));
  closeQuestions();
}

const b64 = buffer => buffer.toString('base64url');
const state = b64(randomBytes(24));
const verifier = b64(randomBytes(48));
let redirect_uri;

async function finish(code) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ code, client_id, client_secret, redirect_uri, code_verifier: verifier, grant_type: 'authorization_code' }),
  });
  const token = await res.json();
  if (!token.refresh_token) throw new Error(token.error_description || token.error || 'Google sent no refresh token.');
  const found = { CLIENT_ID: client_id, CLIENT_SECRET: client_secret, REFRESH_TOKEN: token.refresh_token };

  let listed = 'the same drive as before';
  if (drive_id) {
    // Find out what the ID is, and that this account can open it.
    const drive = p => fetch(API + p, { headers: { Authorization: 'Bearer ' + token.access_token } }).then(async r => ({ ok: r.ok, status: r.status, data: await r.json() }));
    const shared = drive_id === 'root' ? { ok: false } : await drive(`/drives/${encodeURIComponent(drive_id)}?fields=name`);
    const item = shared.ok ? shared : await drive(`/files/${encodeURIComponent(drive_id)}?supportsAllDrives=true&fields=name,mimeType`);
    if (!item.ok) throw new Error(`This Google account can't open that drive or folder (${item.data.error?.message || item.status}). Nothing was saved.`);
    if (!shared.ok && item.data.mimeType !== 'application/vnd.google-apps.folder') throw new Error('That ID is a file, not a folder. Nothing was saved.');
    const sameDrive = drive_id === get('DRIVE_ID');
    found.DRIVE_ID = drive_id;
    // The Worker works out the type from the ID. Storing it only when needed lets people change DRIVE_ID alone later.
    const type = shared.ok ? 'shared_drive' : drive_id === 'root' ? 'root' : 'folder';
    const guess = drive_id === 'root' ? 'root' : /^0A[\w-]{17}$/.test(drive_id) ? 'shared_drive' : 'folder';
    if (type !== guess || existing.has('DRIVE_TYPE') || get('DRIVE_TYPE')) found.DRIVE_TYPE = type;
    found.DRIVE_NAME = (sameDrive && get('DRIVE_NAME')) || item.data.name;
    listed = `the ${shared.ok ? 'shared drive' : 'folder'} "${item.data.name}"`;
  }

  // Settings to create once and never replace.
  const once = { CRYPTO_BASE_KEY: randomBytes(32).toString('hex'), HMAC_BASE_KEY: randomBytes(32).toString('hex'), ENABLE_LOGIN: 'false', ADMIN_PASSWORD: PLACEHOLDER };
  if (local) {
    for (const [key, value] of Object.entries(found)) set(key, value);
    for (const key of ['CRYPTO_BASE_KEY', 'HMAC_BASE_KEY']) if (!get(key)) set(key, once[key]);
    return `Saved in .dev.vars. The site will list ${listed}.`;
  }
  if (existing) for (const key of Object.keys(once)) if (!existing.has(key)) found[key] = once[key];
  if (!uploadSecrets(found)) throw new Error('Signed in to Google, but Cloudflare did not accept the secrets. See the terminal, then run npm run login again.');
  return `Saved as secrets on your Cloudflare Worker. The site will list ${listed}.`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, redirect_uri);
  if (url.pathname !== '/' || url.searchParams.get('state') !== state) { res.writeHead(404).end(); return; }
  let ok = true;
  let message;
  try {
    if (!url.searchParams.get('code')) throw new Error('Sign-in was cancelled: ' + (url.searchParams.get('error') || 'no code'));
    message = await finish(url.searchParams.get('code'));
  } catch (err) { ok = false; message = err.message; }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' });
  res.end((ok ? 'Done. ' : 'Something went wrong. ') + message + '\n\nYou can close this tab.', () => {
    if (!ok) stop(message);
    console.log('\n' + message + '\nNext: npm run deploy\n');
    process.exit(0);
  });
});

async function main() {
  if (!local) {
    await connect();
    existing = existingNames();
    if (!existing) stop('Could not read your Worker from Cloudflare (see above).');
  }
  await questions();
  server.listen(0, '127.0.0.1', () => {
    redirect_uri = `http://127.0.0.1:${server.address().port}`;
    const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id, redirect_uri, state, response_type: 'code', scope: 'https://www.googleapis.com/auth/drive.readonly',
      access_type: 'offline', prompt: 'consent', code_challenge: b64(createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256',
    });
    console.log('\nSign in to Google in the browser window. If none opened, open this address:\n\n' + url + '\n');
    const [command, args] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
    spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
    setTimeout(() => stop('No sign-in after 15 minutes. Run npm run login again.'), 15 * 60 * 1000);
  });
}
main();
