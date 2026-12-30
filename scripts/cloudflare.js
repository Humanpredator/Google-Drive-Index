/** Shared by login.js and deploy.js: runs Wrangler, and asks questions in the terminal. */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { Writable } = require('stream');

const ROOT = path.resolve(__dirname, '..');
const WRANGLER = path.join(ROOT, 'node_modules/wrangler/bin/wrangler.js');
const PLACEHOLDER = 'replace-me'; // src/worker.js treats this as "not set"
const CI = !!(process.env.CI || process.env.WORKERS_CI);
const stop = message => { console.error('\n' + message + '\n'); process.exit(1); };

const args = process.argv.slice(2);
const named = args.indexOf('--name');
const name = named >= 0 ? args[named + 1] : process.env.WRANGLER_CI_OVERRIDE_NAME; // set by Cloudflare Git deploys
const forWorker = name ? ['--name', name] : [];

const wrangler = (list, stdio, input) => spawnSync(process.execPath, [WRANGLER, ...list], { cwd: ROOT, encoding: 'utf8', stdio, input });
const query = list => {
  const r = wrangler(list, 'pipe');
  return { ok: r.status === 0, out: r.stdout || '', text: (r.stdout || '') + (r.stderr || '') };
};

// Asks for one line. `hidden` keeps the answer off the screen.
let lines;
let muted = false;
async function ask(question, hidden = false) {
  if (!lines) {
    const output = new Writable({ write(chunk, _, done) { if (!muted) process.stdout.write(chunk); done(); } });
    Object.defineProperty(output, 'columns', { get: () => process.stdout.columns });
    const rl = readline.createInterface({ input: process.stdin, output, terminal: !!process.stdin.isTTY });
    lines = { rl, next: rl[Symbol.asyncIterator]() };
  }
  lines.rl.setPrompt(question);
  lines.rl.prompt();
  muted = hidden;
  const { value, done } = await lines.next.next();
  muted = false;
  if (hidden) process.stdout.write('\n');
  if (done) stop('Cancelled.');
  return value.trim();
}
const closeQuestions = () => { if (lines) lines.rl.close(); };

// Makes sure Wrangler is installed, signed in, and knows which Cloudflare account to use.
async function connect() {
  if (!fs.existsSync(WRANGLER)) stop('Run "npm install" first.');
  if (CI || process.env.CLOUDFLARE_API_TOKEN) return;
  let who = query(['whoami', '--json']);
  if (!who.ok) {
    console.log('Sign in to Cloudflare in the browser window that opens.');
    if (wrangler(['login'], 'inherit').status !== 0) stop('Not signed in to Cloudflare.');
    who = query(['whoami', '--json']);
  }
  let accounts = [];
  try { accounts = JSON.parse(who.out).accounts || []; } catch (_) { /* Wrangler asks by itself */ }
  if (accounts.length > 1 && !process.env.CLOUDFLARE_ACCOUNT_ID) {
    console.log('\nYour Cloudflare accounts:\n' + accounts.map((a, i) => `  ${i + 1}. ${a.name}`).join('\n'));
    let pick;
    while (!pick) pick = accounts[Number(await ask('Which one? ')) - 1];
    process.env.CLOUDFLARE_ACCOUNT_ID = pick.id;
  }
}

// Names of the variables and secrets the live Worker has; null when that can't be determined.
function existingNames() {
  const status = query(['deployments', 'status', ...forWorker, '--json']);
  if (/code: 10007/.test(status.text)) return new Set();
  try {
    const names = new Set();
    if (status.ok) {
      for (const { version_id } of JSON.parse(status.out).versions) {
        const version = query(['versions', 'view', version_id, ...forWorker, '--json']);
        for (const binding of JSON.parse(version.out).resources.bindings || []) names.add(binding.name);
      }
    } else { // a Worker that only has secrets so far
      for (const secret of JSON.parse(query(['secret', 'list', ...forWorker]).out)) names.add(secret.name);
    }
    return names;
  } catch (_) {
    console.error(status.text.trim());
    return null;
  }
}

// Piped to Wrangler, so the values are never written to disk.
const uploadSecrets = values => wrangler(['secret', 'bulk', ...forWorker], ['pipe', 'inherit', 'inherit'], JSON.stringify(values)).status === 0;

module.exports = { ROOT, PLACEHOLDER, args, stop, wrangler, ask, closeQuestions, connect, existingNames, uploadSecrets };
