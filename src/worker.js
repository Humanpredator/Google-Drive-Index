// Google Drive Index (GDI) v3.0.0
// A serverless Google Drive directory listing for Cloudflare Workers.
//
// The built file (dist/worker.js) is self-contained: the web UI is embedded, so you can
// paste it straight into the Cloudflare dashboard. Edit the config below, or generate a
// ready-made file with the generator (generator/worker.js).
//
// Values written as env('NAME', fallback) can also come from Worker variables/secrets
// (Settings → Variables) or, for local development, from the .dev.vars file.

/* eslint-disable no-undef */
const env = (name, fallback) => {
  const v = globalThis[name];
  return v !== undefined && v !== null && v !== '' ? v : fallback;
};
const envBool = (name, fallback) => {
  const v = env(name, undefined);
  return v === undefined ? fallback : v === true || String(v).toLowerCase() === 'true';
};

// ============================================================================
// CONFIGURATION
// ============================================================================

const environment = 'production'; // 'production' | 'development' (development logs more and shows the debug panel option)

// Service accounts: add one or more key objects ({...}, {...}); a random one is used per isolate.
const serviceaccounts = [];
const randomserviceaccount = serviceaccounts[Math.floor(Math.random() * serviceaccounts.length)]; // do not edit

// Extra Workers that serve downloads/streams to spread the load, e.g. ['https://dl1.example.workers.dev']
const domains_for_dl = [''];
const domain_for_dl = domains_for_dl[Math.floor(Math.random() * domains_for_dl.length)]; // do not edit

const blocked_region = []; // ISO country codes to block, e.g. ['IN', 'US']
const blocked_asn = []; // ASN numbers to block, e.g. [16509]

const authConfig = {
  "siteName": "Google Drive Index", // Website name
  "client_id": env('CLIENT_ID', ''), // OAuth client ID from Google Cloud Console
  "client_secret": env('CLIENT_SECRET', ''), // OAuth client secret
  "refresh_token": env('REFRESH_TOKEN', ''), // OAuth refresh token
  "service_account": false, // true to use the service account(s) above instead of OAuth
  "service_account_json": randomserviceaccount, // do not edit
  "files_list_page_size": 100,
  "search_result_list_page_size": 100,
  "enable_cors_file_down": false, // add Access-Control-Allow-Origin: * to downloads
  "enable_password_file_verify": false, // protect folders that contain a ".password" file
  "direct_link_protection": false, // only allow downloads that come from this site's pages
  "disable_anonymous_download": false, // require a login session for download links too
  "file_link_expiry": 7, // days before a generated download link stops working
  "search_all_drives": true, // search every drive the account can see, not only the current one
  "enable_login": envBool('ENABLE_LOGIN', false), // require users to sign in
  "enable_signup": false, // reserved
  "enable_social_login": false, // allow "Sign in with Google" for listed users
  "google_client_id_for_login": "", // OAuth client used for "Sign in with Google"
  "google_client_secret_for_login": "",
  "redirect_domain": "", // this site's origin for the Google sign-in redirect, e.g. https://index.example.com
  "login_database": "Local", // "Local" (users_list below) | "KV" | "D1"
  "login_days": 7, // days a sign-in lasts
  "enable_ip_lock": false, // download links only work from the IP that requested them
  "single_session": false, // one active session per user (needs the ENV KV binding)
  "ip_changed_action": false, // sign the user out when their IP changes (needs the ENV KV binding)
  "cors_domain": "*", // Access-Control-Allow-Origin for API responses
  "users_list": [
    {
      "username": "admin",
      "password": env('ADMIN_PASSWORD', 'change-me')
    }
  ],
  "roots": [
    {
      "id": "root",
      "type": "root", // "root" (My Drive) | "folder" | "shared_drive"
      "name": "My Drive",
      "protect_file_link": false
    }
  ]
};

// Encryption keys (64 hex characters each). Generate with `npm run keys`.
// If left empty they are derived from your Drive credentials, which is safe but means
// links change whenever the credentials change.
const crypto_base_key = env('CRYPTO_BASE_KEY', '');
const hmac_base_key = env('HMAC_BASE_KEY', '');

const uiConfig = {
  "theme": "auto", // "auto" | "dark" | "light"
  "accent_color": "#6366f1", // any CSS colour
  "version": "3.0.0", // do not edit
  "debug_mode": false, // show a request log panel at the bottom of the page
  "logo_image": false, // true: logo_link_name is an image URL; false: it is text
  "logo_height": "28px",
  "logo_width": "",
  "logo_link_name": "", // logo image URL or text; empty uses siteName
  "favicon": "", // favicon URL; empty uses the built-in icon
  "default_view": "list", // "list" | "grid"
  "fixed_header": true, // keep the top bar visible while scrolling
  "fixed_footer": false,
  "hide_footer": false,
  "contact_link": "", // adds a Contact button when set
  "copyright_year": new Date().getFullYear(),
  "company_name": "Google Drive Index",
  "company_link": "",
  "credit": true, // show "Powered by GDI" in the footer
  "display_size": true, // show file sizes
  "display_time": true, // show modified dates
  "display_download": true, // show download buttons in lists
  "disable_player": false, // no in-page audio/video players
  "disable_video_download": false, // hide download buttons on video pages
  "disable_audio_download": false, // hide download buttons on audio pages
  "allow_selecting_files": true, // checkboxes to copy many links at once
  "second_domain_for_dl": false, // send downloads through domains_for_dl instead of this domain
  "poster": "", // default video poster URL
  "audioposter": "", // default audio cover URL
  "render_head_md": true, // show HEAD.md above folder listings
  "render_readme_md": true, // show README.md below folder listings
  "downloaddomain": domain_for_dl, // do not edit
  "show_logout_button": true, // only shown when login is enabled
  "show_quota": false, // show the Drive storage bar
};

const player_config = {
  "player": "artplayer", // "artplayer" | "plyr" | "videojs" | "dplayer" | "jwplayer" | "native"
  "subtitles": true, // load .srt/.vtt/.ass files named like the video (Movie.en.srt, Movie.French.srt) from the same folder
  "remember_position": true, // resume videos where the visitor stopped (stored in their browser)
  "artplayer_version": "5.4.0",
  "videojs_version": "8.12.0",
  "plyr_io_version": "3.7.8",
  "jwplayer_version": "8.16.2"
};

// ============================================================================
// INTERNALS — no need to edit below this line
// ============================================================================

const GDI_VERSION = '3.0.0';
const GDI_ASSETS = null; // @@GDI_ASSETS@@ replaced with the embedded UI by `npm run build`
const dev_mode = env('GDI_ENV', environment) !== 'production';

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const LIST_FIELDS = 'nextPageToken, files(id, name, mimeType, size, modifiedTime, driveId, fileExtension, hasThumbnail)';
const ITEM_FIELDS = 'id, name, mimeType, size, modifiedTime, createdTime, driveId, fileExtension, parents, hasThumbnail';
const HIDDEN_MIME = ['application/vnd.google-apps.shortcut', 'application/vnd.google-apps.form', 'application/vnd.google-apps.site'];
const HIDDEN_Q = HIDDEN_MIME.map(m => `mimeType != '${m}'`).join(' and ') + ` and name != '.password'`;

const GDOC_EXPORT_FORMATS = {
  'application/vnd.google-apps.document': [
    { label: 'PDF', mime: 'application/pdf', ext: 'pdf' },
    { label: 'DOCX', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: 'docx' },
    { label: 'TXT', mime: 'text/plain', ext: 'txt' }],
  'application/vnd.google-apps.spreadsheet': [
    { label: 'PDF', mime: 'application/pdf', ext: 'pdf' },
    { label: 'XLSX', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx' },
    { label: 'CSV', mime: 'text/csv', ext: 'csv' }],
  'application/vnd.google-apps.presentation': [
    { label: 'PDF', mime: 'application/pdf', ext: 'pdf' },
    { label: 'PPTX', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ext: 'pptx' }],
  'application/vnd.google-apps.drawing': [
    { label: 'PNG', mime: 'image/png', ext: 'png' },
    { label: 'PDF', mime: 'application/pdf', ext: 'pdf' }],
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const enc = new TextEncoder();
const dec = new TextDecoder();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const qEsc = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeJSON = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const query = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');

function b64url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(str) {
  const s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const hexToBytes = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
const bytesToHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json;charset=UTF-8', 'Access-Control-Allow-Origin': authConfig.cors_domain, ...extra },
  });
}
function htmlResponse(body, status = 200, extra = {}) {
  return new Response(body, { status, headers: { 'Content-Type': 'text/html;charset=UTF-8', ...extra } });
}
function redirect(location, extra = {}) {
  return new Response(null, { status: 302, headers: { Location: location, ...extra } });
}
function getCookie(request, name) {
  const m = (request.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? m[1] : null;
}
const clearSession = 'session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';

async function fetchRetry(url, init, tries = 3) {
  let res;
  for (let i = 0; i < tries; i++) {
    res = await fetch(url, init);
    if (res.ok || (res.status < 500 && res.status !== 429)) return res;
    await sleep(500 * (i + 1));
  }
  return res;
}

// ---------------------------------------------------------------------------
// Crypto: AES-CBC + HMAC-SHA256 (encrypt-then-MAC). Every token we hand out is
// authenticated, so tampered or forged values are rejected before decryption.
// ---------------------------------------------------------------------------
let _keys;
function keys() {
  if (!_keys) _keys = (async () => {
    const material = async (hex, label) => {
      if (/^[0-9a-f]{64}$/i.test(hex)) return hexToBytes(hex);
      if (hex) return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(hex)));
      // Derive a stable key from the Drive credentials when none is configured.
      const seed = [label, authConfig.client_secret, authConfig.refresh_token, JSON.stringify(authConfig.service_account_json || '')].join('|');
      return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(seed)));
    };
    const aesRaw = await material(crypto_base_key, 'gdi-aes');
    const macRaw = await material(hmac_base_key, 'gdi-mac');
    return {
      aes: await crypto.subtle.importKey('raw', aesRaw, 'AES-CBC', false, ['encrypt', 'decrypt']),
      mac: await crypto.subtle.importKey('raw', macRaw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']),
    };
  })();
  return _keys;
}

async function seal(text) {
  const k = await keys();
  const iv = crypto.getRandomValues(new Uint8Array(16));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, k.aes, enc.encode(text)));
  const body = new Uint8Array(16 + ct.length);
  body.set(iv); body.set(ct, 16);
  const tag = new Uint8Array(await crypto.subtle.sign('HMAC', k.mac, body)).slice(0, 16);
  const out = new Uint8Array(body.length + 16);
  out.set(body); out.set(tag, body.length);
  return b64url(out);
}

async function unseal(token) {
  if (!token || typeof token !== 'string' || token.length > 4096) throw new Error('bad token');
  const k = await keys();
  const raw = unb64url(token);
  if (raw.length < 48) throw new Error('bad token');
  const body = raw.slice(0, raw.length - 16);
  const tag = raw.slice(raw.length - 16);
  const expected = new Uint8Array(await crypto.subtle.sign('HMAC', k.mac, body)).slice(0, 16);
  let diff = 0;
  for (let i = 0; i < 16; i++) diff |= expected[i] ^ tag[i];
  if (diff !== 0) throw new Error('bad token');
  const pt = await crypto.subtle.decrypt({ name: 'AES-CBC', iv: body.slice(0, 16) }, k.aes, body.slice(16));
  return dec.decode(pt);
}

async function macHex(text) {
  const k = await keys();
  return bytesToHex(new Uint8Array(await crypto.subtle.sign('HMAC', k.mac, enc.encode(text))));
}
async function safeEqual(a, b) {
  // Compare via HMAC so timing does not depend on where the strings differ.
  const [x, y] = await Promise.all([macHex('cmp|' + a), macHex('cmp|' + b)]);
  return x === y;
}

// Signed download link. The token carries file id, drive, expiry and (optionally) the client IP.
async function generateLink(file_id, drive_order, user_ip) {
  const payload = { i: file_id, d: drive_order, e: Date.now() + 86400000 * authConfig.file_link_expiry };
  if (authConfig.enable_ip_lock && user_ip) payload.p = user_ip;
  return '/download.aspx?t=' + (await seal(JSON.stringify(payload)));
}

// ---------------------------------------------------------------------------
// Sessions: cookie = sealed {u: username, e: expiry, n: nonce}
// ---------------------------------------------------------------------------
async function createSession(username, user_ip) {
  const nonce = b64url(crypto.getRandomValues(new Uint8Array(12)));
  const exp = Date.now() + 86400000 * authConfig.login_days;
  const token = await seal(JSON.stringify({ u: username, e: exp, n: nonce }));
  if (authConfig.single_session) await ENV.put(username + '_session', nonce);
  if (authConfig.ip_changed_action && user_ip) await ENV.put(username + '_ip', user_ip);
  return `session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${86400 * authConfig.login_days}`;
}

// Returns { user } on success or { error } describing why the session is not valid.
async function readSession(request, user_ip) {
  const token = getCookie(request, 'session');
  if (!token) return { error: null };
  let s;
  try { s = JSON.parse(await unseal(token)); } catch (_) { return { error: 'Invalid session' }; }
  if (!s || !s.u || !(s.e > Date.now())) return { error: 'Session expired' };
  if (authConfig.single_session && (await ENV.get(s.u + '_session')) !== s.n) return { error: 'Signed in somewhere else' };
  if (authConfig.ip_changed_action && user_ip && (await ENV.get(s.u + '_ip')) !== user_ip) return { error: 'IP changed, please sign in again' };
  if (!(await findUser(s.u))) return { error: 'Account not found' };
  return { user: s.u };
}

async function findUser(username) {
  if (!username) return null;
  const db = String(authConfig.login_database).toLowerCase();
  if (db === 'kv') {
    const pw = await ENV.get(username);
    return pw === null ? null : { username, password: pw };
  }
  if (db === 'd1') {
    const row = await DB.prepare('SELECT username, password FROM users WHERE username = ?').bind(username).first();
    return row || null;
  }
  return authConfig.users_list.find(u => u.username === username) || null;
}

// ---------------------------------------------------------------------------
// Google OAuth access tokens (global creds + optional per-drive creds)
// ---------------------------------------------------------------------------
const tokenCache = new Map();

async function accessTokenFor(creds) {
  const key = creds.service_account ? 'sa:' + (creds.service_account_json?.client_email || '') : 'oauth:' + creds.client_id + ':' + (creds.refresh_token || '').slice(-12);
  const hit = tokenCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.token;
  let body;
  if (creds.service_account && creds.service_account_json) {
    body = { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: await serviceAccountJWT(creds.service_account_json) };
  } else {
    if (!creds.client_id || !creds.refresh_token) throw new Error('Drive credentials are missing. Set client_id, client_secret and refresh_token.');
    body = { client_id: creds.client_id, client_secret: creds.client_secret, refresh_token: creds.refresh_token, grant_type: 'refresh_token' };
  }
  const res = await fetchRetry(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: query(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error('Could not get a Google access token: ' + (data.error_description || data.error || res.status));
  tokenCache.set(key, { token: data.access_token, expires: Date.now() + ((data.expires_in || 3600) - 120) * 1000 });
  return data.access_token;
}

async function serviceAccountJWT(sa) {
  const iat = Math.floor(Date.now() / 1000);
  const part = o => b64url(enc.encode(JSON.stringify(o)));
  const unsigned = part({ alg: 'RS256', typ: 'JWT' }) + '.' + part({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/drive', aud: TOKEN_URL, exp: iat + 3600, iat });
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(unsigned)));
  return unsigned + '.' + b64url(sig);
}

// ---------------------------------------------------------------------------
// Drive wrapper: one instance per configured root
// ---------------------------------------------------------------------------
class GoogleDrive {
  constructor(order) {
    this.order = order;
    this.root = authConfig.roots[order];
    this.paths = new Map([['/', this.root.id]]);
    this.files = new Map();
    this.passwords = new Map();
    const r = this.root;
    this.creds = (r.client_id && r.client_secret && r.refresh_token) || (r.service_account && r.service_account_json) ? r : authConfig;
  }

  get isSharedDrive() { return this.root.type === 'shared_drive'; }

  async headers(extra = {}) {
    return { Authorization: 'Bearer ' + (await accessTokenFor(this.creds)), ...extra };
  }

  async api(path, params = {}, init = {}) {
    const url = DRIVE_API + path + (Object.keys(params).length ? '?' + query(params) : '');
    const res = await fetchRetry(url, { ...init, headers: await this.headers(init.headers) });
    return res;
  }

  async apiJSON(path, params) {
    const res = await this.api(path, params);
    if (!res.ok) return null;
    return res.json();
  }

  findItemById(id) {
    return this.apiJSON('/files/' + encodeURIComponent(id), { fields: ITEM_FIELDS, supportsAllDrives: true });
  }

  async realRootId() {
    if (!this._realRoot) this._realRoot = (await this.findItemById('root'))?.id || 'root';
    return this._realRoot;
  }

  // Resolve "/a/b/" to a folder id, caching each level.
  async findPathId(path) {
    if (this.paths.has(path)) return this.paths.get(path);
    let cur = '/';
    let id = this.paths.get('/');
    for (const name of path.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean)) {
      cur += name + '/';
      if (!this.paths.has(cur)) {
        const r = await this.apiJSON('/files', {
          q: `'${qEsc(id)}' in parents and mimeType = '${FOLDER_MIME}' and name = '${qEsc(decodeURIComponent(name))}' and trashed = false`,
          fields: 'files(id)', includeItemsFromAllDrives: true, supportsAllDrives: true, pageSize: 1,
        });
        const found = r?.files?.[0]?.id || null;
        if (!found) return null; // do not cache misses: the folder may be created later
        this.paths.set(cur, found);
      }
      id = this.paths.get(cur);
    }
    return id;
  }

  async getFile(path) {
    if (this.files.has(path)) return this.files.get(path);
    const parts = path.split('/');
    const name = decodeURIComponent(parts.pop());
    const parent = await this.findPathId(parts.join('/') + '/');
    if (!parent) return null;
    const r = await this.apiJSON('/files', {
      q: `'${qEsc(parent)}' in parents and name = '${qEsc(name)}' and trashed = false and mimeType != 'application/vnd.google-apps.shortcut'`,
      fields: 'files(id, name, mimeType, size, createdTime, modifiedTime, driveId, fileExtension, hasThumbnail)',
      includeItemsFromAllDrives: true, supportsAllDrives: true, pageSize: 1,
    });
    const file = r?.files?.[0] || null;
    if (file) this.files.set(path, file);
    return file;
  }

  async listFolder(parent, page_token = null, page_index = 0) {
    const empty = { nextPageToken: null, curPageIndex: page_index, data: { files: [] } };
    if (!parent) return empty;
    const r = await this.apiJSON('/files', {
      q: `'${qEsc(parent)}' in parents and trashed = false and ${HIDDEN_Q}`,
      orderBy: 'folder, name', fields: LIST_FIELDS, pageSize: authConfig.files_list_page_size,
      pageToken: page_token || undefined, includeItemsFromAllDrives: true, supportsAllDrives: true,
    });
    if (!r) return empty;
    return { nextPageToken: r.nextPageToken || null, curPageIndex: page_index, data: { files: r.files || [] } };
  }

  async listPath(path, page_token, page_index) {
    return this.listFolder(await this.findPathId(path), page_token, page_index);
  }

  async folderPassword(path) {
    if (this.passwords.has(path)) return this.passwords.get(path);
    const file = await this.getFile(path + '.password');
    let pw = null;
    if (file) {
      const res = await this.api('/files/' + file.id, { alt: 'media', supportsAllDrives: true });
      pw = res.ok ? (await res.text()).trim() : null;
    }
    this.passwords.set(path, pw);
    return pw;
  }

  async search(keyword, page_token = null, page_index = 0) {
    const words = String(keyword || '').replace(/(!=)|['"=<>/\\:]/g, '').replace(/[,，|(){}]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return { nextPageToken: null, curPageIndex: page_index, data: { files: [] } };
    const params = { includeItemsFromAllDrives: true, supportsAllDrives: true };
    if (authConfig.search_all_drives) params.corpora = 'allDrives';
    else if (this.isSharedDrive) { params.corpora = 'drive'; params.driveId = this.root.id; }
    else { params.corpora = 'user'; delete params.includeItemsFromAllDrives; }
    Object.assign(params, {
      q: `trashed = false and ${HIDDEN_Q} and (${words.map(w => `name contains '${w}'`).join(' and ')})`,
      fields: LIST_FIELDS, pageSize: authConfig.search_result_list_page_size, orderBy: 'folder, name',
      pageToken: page_token || undefined,
    });
    const r = await this.apiJSON('/files', params);
    return { nextPageToken: r?.nextPageToken || null, curPageIndex: page_index, data: { files: r?.files || [] } };
  }

  // Walk up the parent chain until we meet a configured root. Returns [path, driveOrder] or null.
  async findPathById(id) {
    const top = this.isSharedDrive ? this.root.id : await this.realRootId();
    const rootIds = authConfig.roots.map(r => r.id);
    const chain = [];
    let item = await this.findItemById(id);
    if (!item) return null;
    chain.push(item);
    for (let depth = 0; depth < 64; depth++) {
      const parent = item.parents?.[0];
      if (!parent) return null;
      let idx = rootIds.indexOf(parent);
      if (idx < 0 && parent === top) idx = this.order;
      if (idx >= 0) {
        const names = chain.map(f => encodeURIComponent(f.name)).reverse();
        let path = '/' + names.join('/');
        if (chain[0].mimeType === FOLDER_MIME) path += '/';
        return [path, idx];
      }
      item = await this.findItemById(parent);
      if (!item) return null;
      chain.push(item);
    }
    return null;
  }
}

let gds = null;
function drives() {
  if (!gds) gds = authConfig.roots.map((_, i) => new GoogleDrive(i));
  return gds;
}

// ---------------------------------------------------------------------------
// Turn raw Drive file objects into client-safe ones (ids sealed, links signed)
// ---------------------------------------------------------------------------
async function publicFile(file, gd, user_ip, extra = {}) {
  // eslint-disable-next-line no-unused-vars -- driveId and parents are left out on purpose
  const { id, driveId, parents, ...rest } = file;
  const out = { ...rest, id: await seal(id + '|' + gd.order), ...extra };
  if (file.mimeType !== FOLDER_MIME) out.link = await generateLink(id, gd.order, user_ip);
  return out;
}

async function openId(token) {
  const [id, order] = (await unseal(token)).split('|');
  return { id, order: Number(order) || 0 };
}

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------
const DEFAULT_FAVICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#6366f1"/><path d="M8 11.5A2.5 2.5 0 0 1 10.5 9h4l2 2.5h5A2.5 2.5 0 0 1 24 14v6.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 8 20.5z" fill="#fff"/></svg>');

function assetUrl(kind) {
  return `/__gdi/${GDI_ASSETS ? GDI_ASSETS.hash : 'dev'}/app.${kind}`;
}

function themeBoot() {
  return `<script>(function(){try{var u=localStorage.getItem('gdi-theme'),t=(u==='dark'||u==='light')?u:String(${safeJSON(uiConfig.theme || 'auto')}).toLowerCase();if(['dark','darkly','cyborg','slate','solar','superhero','vapor','quartz'].indexOf(t)>=0)t='dark';else if(t!=='auto')t='light';if(t==='auto')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;document.documentElement.style.setProperty('--accent',${safeJSON(uiConfig.accent_color || '#6366f1')});}catch(e){}})();</script>`;
}

function head(title) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="dark light">
<title>${escHtml(title)}</title><link rel="icon" href="${escHtml(uiConfig.favicon || DEFAULT_FAVICON)}">
${themeBoot()}<link rel="stylesheet" href="${assetUrl('css')}">`;
}

function shell(model = {}, extra = {}) {
  // Date at startup is frozen at 1970 in Workers, so resolve the year per request.
  const year = Number(uiConfig.copyright_year) > 1970 ? uiConfig.copyright_year : new Date().getFullYear();
  const boot = {
    ui: { ...uiConfig, copyright_year: year }, player: player_config, version: GDI_VERSION, siteName: authConfig.siteName,
    drives: authConfig.roots.map(r => r.name), login: !!authConfig.enable_login, model, ...extra,
  };
  return `${head(authConfig.siteName)}
<script>window.__GDI=${safeJSON(boot)};</script>
<script defer src="${assetUrl('js')}"></script></head>
<body><div id="app"></div><noscript>This site needs JavaScript.</noscript></body></html>`;
}

function loginPage(error = '') {
  const google = authConfig.enable_social_login && authConfig.google_client_id_for_login;
  return `${head('Sign in · ' + authConfig.siteName)}</head><body class="auth">
<main class="auth-card">
  <div class="auth-brand"><span class="brand-mark"></span><h1>${escHtml(authConfig.siteName)}</h1><p>Sign in to continue</p></div>
  <div id="err" class="alert alert-error"${error ? '' : ' hidden'}>${escHtml(error)}</div>
  <form id="f" class="stack">
    <label class="field"><span>Username</span><input name="username" autocomplete="username" required autofocus></label>
    <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
    <button class="btn btn-primary btn-block" id="b">Sign in</button>
  </form>
  ${google ? `<div class="divider"><span>or</span></div><a class="btn btn-block" href="/google_login">Continue with Google</a>` : ''}
</main>
<script>
var q=new URLSearchParams(location.search).get('error'),e=document.getElementById('err');if(q){e.textContent=q;e.hidden=false}
document.getElementById('f').onsubmit=function(ev){ev.preventDefault();var b=document.getElementById('b');b.disabled=true;b.textContent='Signing in…';
fetch('/login',{method:'POST',body:new URLSearchParams(new FormData(this))}).then(function(r){return r.json()}).then(function(d){
if(d.ok){location.href=d.redirect||'/';return}e.textContent=d.message||'Sign in failed';e.hidden=false;b.disabled=false;b.textContent='Sign in'})
.catch(function(){e.textContent='Network error';e.hidden=false;b.disabled=false;b.textContent='Sign in'})};
</script></body></html>`;
}

function messagePage(title, message, status = 200, action = '') {
  return htmlResponse(`${head(title)}</head><body class="auth"><main class="auth-card center">
<h1>${escHtml(title)}</h1><p class="muted">${escHtml(message)}</p>${action}</main></body></html>`, status);
}

// ---------------------------------------------------------------------------
// Downloads
// ---------------------------------------------------------------------------
async function download(gd, id, request, inline, exportFmt) {
  const dlDomains = domains_for_dl.filter(Boolean);
  if (uiConfig.second_domain_for_dl === true && dlDomains.length && !dlDomains.some(d => request.url.startsWith(d))) {
    return messagePage('Downloads disabled', 'Downloads are served from another domain. Use the download button on the file page.', 403);
  }
  const file = await gd.findItemById(id);
  if (!file) return messagePage('Not found', 'This file does not exist or is no longer shared.', 404);
  const cors = authConfig.enable_cors_file_down ? { 'Access-Control-Allow-Origin': '*' } : {};
  const disposition = name => (inline ? 'inline' : 'attachment') + `; filename*=UTF-8''${encodeURIComponent(name)}`;

  const formats = GDOC_EXPORT_FORMATS[file.mimeType];
  if (formats) {
    const fmt = formats.find(f => f.ext === exportFmt) || formats[0];
    const res = await gd.api(`/files/${id}/export`, { mimeType: fmt.mime });
    if (!res.ok) return new Response(await res.text(), { status: res.status });
    return new Response(res.body, { headers: { 'Content-Type': fmt.mime, 'Content-Disposition': disposition(`${file.name}.${fmt.ext}`), ...cors } });
  }

  const range = request.headers.get('Range');
  const res = await gd.api(`/files/${id}`, { alt: 'media', supportsAllDrives: true }, { headers: range ? { Range: range } : {} });
  if (!res.ok) {
    if (res.status === 404) return messagePage('Not found', 'This file does not exist or is no longer shared.', 404);
    if (res.status === 403) return messagePage('Download limit reached', 'Google is limiting downloads of this file right now. Try again later.', 403);
    return new Response(await res.text(), { status: res.status });
  }
  const headers = new Headers(res.headers);
  headers.set('Content-Disposition', disposition(file.name));
  headers.set('Accept-Ranges', 'bytes');
  headers.delete('Set-Cookie');
  for (const [k, v] of Object.entries(cors)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

async function thumbnail(gd, id, request) {
  const cache = caches.default;
  const cacheKey = new Request(new URL(request.url).origin + '/__thumb/' + gd.order + '/' + id);
  const hit = await cache.match(cacheKey);
  if (hit) return hit;
  const meta = await gd.apiJSON('/files/' + id, { fields: 'thumbnailLink', supportsAllDrives: true });
  if (!meta?.thumbnailLink) return new Response(null, { status: 404 });
  const img = await fetch(meta.thumbnailLink.replace(/=s\d+$/, '=s400'), { headers: await gd.headers() });
  if (!img.ok) return new Response(null, { status: 404 });
  const out = new Response(img.body, { headers: { 'Content-Type': img.headers.get('Content-Type') || 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });
  await cache.put(cacheKey, out.clone()).catch(() => {});
  return out;
}

// ---------------------------------------------------------------------------
// Request handling
// ---------------------------------------------------------------------------
async function handleRequest(request) {
  const url = new URL(request.url);
  const path = url.pathname;
  const user_ip = request.headers.get('CF-Connecting-IP') || '';
  const method = request.method;

  // Static UI assets (embedded at build time)
  if (path.startsWith('/__gdi/')) {
    if (!GDI_ASSETS) return new Response('UI not built. Run "npm run build" (wrangler dev does this for you).', { status: 500 });
    const isJs = path.endsWith('.js');
    return new Response(isJs ? GDI_ASSETS.js : GDI_ASSETS.css, {
      headers: { 'Content-Type': isJs ? 'application/javascript;charset=UTF-8' : 'text/css;charset=UTF-8', 'Cache-Control': 'public, max-age=31536000, immutable' },
    });
  }
  // Older versions registered a service worker; replace it with one that removes itself.
  if (path === '/sw.js') {
    return new Response("self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister().then(()=>self.clients.matchAll()).then(c=>c.forEach(x=>x.navigate(x.url)))));", { headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' } });
  }
  if (path === '/favicon.ico') return redirect(uiConfig.favicon || DEFAULT_FAVICON);

  // Region / ASN blocking
  const region = (request.headers.get('cf-ipcountry') || '').toUpperCase();
  if ((region && blocked_region.includes(region)) || (request.cf?.asn && blocked_asn.includes(request.cf.asn))) {
    return messagePage('Access denied', 'This site is not available in your region.', 403);
  }

  if (path === '/logout') return redirect(authConfig.enable_login ? '/login' : '/', { 'Set-Cookie': clearSession });

  // ---- Authentication ----
  if (authConfig.enable_login) {
    if (path === '/login' && method === 'POST') {
      const form = await request.formData();
      const username = String(form.get('username') || '').trim();
      const password = String(form.get('password') || '');
      const user = await findUser(username);
      const ok = !!user && !!user.password && (await safeEqual(String(user.password), password));
      if (!ok) return json({ ok: false, message: 'Invalid username or password.' });
      return json({ ok: true, redirect: '/' }, 200, { 'Set-Cookie': await createSession(username, user_ip) });
    }
    if (path === '/google_login' && authConfig.enable_social_login) {
      const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
      const params = query({
        client_id: authConfig.google_client_id_for_login, redirect_uri: (authConfig.redirect_domain || url.origin) + '/google_callback',
        response_type: 'code', scope: 'openid email', state, prompt: 'select_account',
      });
      return redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params, { 'Set-Cookie': `gdi_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600` });
    }
    if (path === '/google_callback' && authConfig.enable_social_login) {
      const state = url.searchParams.get('state');
      if (!state || state !== getCookie(request, 'gdi_state')) return redirect('/login?error=' + encodeURIComponent('Sign-in expired, please try again'));
      const res = await fetch(TOKEN_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: query({
          code: url.searchParams.get('code') || '', client_id: authConfig.google_client_id_for_login, client_secret: authConfig.google_client_secret_for_login,
          redirect_uri: (authConfig.redirect_domain || url.origin) + '/google_callback', grant_type: 'authorization_code',
        }),
      });
      const data = await res.json().catch(() => ({}));
      let claims = {};
      try { claims = JSON.parse(dec.decode(unb64url(data.id_token.split('.')[1]))); } catch (_) { /* handled below */ }
      if (!res.ok || claims.aud !== authConfig.google_client_id_for_login || !claims.email_verified || !(await findUser(claims.email))) {
        return redirect('/login?error=' + encodeURIComponent('This Google account is not allowed'), { 'Set-Cookie': clearSession });
      }
      const headers = new Headers({ Location: '/' });
      headers.append('Set-Cookie', await createSession(claims.email, user_ip));
      headers.append('Set-Cookie', 'gdi_state=; Path=/; Max-Age=0');
      return new Response(null, { status: 302, headers });
    }
    const anonymousDownload = path === '/download.aspx' && !authConfig.disable_anonymous_download;
    if (!anonymousDownload) {
      const s = await readSession(request, user_ip);
      if (!s.user) {
        if (method === 'POST') return json({ ok: false, error: { code: 401, message: s.error || 'Please sign in.' } }, 401);
        if (path === '/login' || !s.error) return htmlResponse(loginPage(), 401, s.error ? { 'Set-Cookie': clearSession } : {});
        return redirect('/login?error=' + encodeURIComponent(s.error), { 'Set-Cookie': clearSession });
      }
      if (path === '/login') return redirect('/');
    }
  } else if (path === '/login') {
    return redirect('/');
  }

  const gdList = drives();

  // ---- Signed downloads ----
  if (path === '/download.aspx') {
    let p;
    try { p = JSON.parse(await unseal(url.searchParams.get('t'))); } catch (_) { return messagePage('Invalid link', 'This download link is not valid.', 400); }
    if (!(p.e > Date.now())) return messagePage('Link expired', 'This download link has expired. Open the file page again to get a new one.', 410);
    if (p.p && p.p !== user_ip) return messagePage('Link locked', 'This download link only works on the network it was created on.', 403);
    const gd = gdList[p.d] || gdList[0];
    if (url.searchParams.get('thumb') === '1') return thumbnail(gd, p.i, request);
    return download(gd, p.i, request, url.searchParams.get('inline') === 'true', url.searchParams.get('fmt'));
  }

  // ---- ID lookups: /?driveid=ID and /findpath?id=ID ----
  const lookupId = path === '/' ? url.searchParams.get('driveid') : path === '/findpath' ? url.searchParams.get('id') : null;
  if (lookupId) {
    const view = (url.searchParams.get('view') || 'false') === 'true';
    for (const gd of gdList) {
      const found = await gd.findPathById(lookupId).catch(() => null);
      if (found) return redirect(`/${found[1]}:${found[0]}${view ? '?a=view' : ''}`);
    }
    if (await gdList[0].findItemById(lookupId)) return redirect('/fallback?id=' + encodeURIComponent(await seal(lookupId + '|0')) + (view ? '&a=view' : ''));
    return messagePage('Not found', 'No file with that ID is shared here.', 404);
  }

  if (path === '/') return htmlResponse(shell({ page: 'home' }));
  if (path === '/fallback') return htmlResponse(shell({ page: 'fallback' }));

  if (authConfig.direct_link_protection) {
    const referer = request.headers.get('Referer');
    if (!referer || new URL(referer).hostname !== url.hostname) {
      return messagePage('Direct link', 'Open this link from the site to continue.', 401, `<a class="btn btn-primary" href="${escHtml(url.href)}">Continue</a>`);
    }
  }

  // ---- Drive routes: /N:command and /N:/path ----
  const m = path.match(/^\/(\d+):(.*)$/);
  if (!m) return redirect('/');
  const gd = gdList[Number(m[1])];
  if (!gd) return redirect('/');
  const rest = m[2];

  if (!rest.startsWith('/')) {
    const command = rest.split('/')[0];
    if (command === 'search') {
      if (method !== 'POST') return htmlResponse(shell({ page: 'search', q: url.searchParams.get('q') || '' }, { current: gd.order }));
      const body = await request.json().catch(() => ({}));
      const result = await gd.search(body.q, body.page_token, Number(body.page_index) || 0);
      const rootIds = authConfig.roots.map(r => r.id);
      result.data.files = await Promise.all(result.data.files.map(f => {
        // rootIdx: >=0 file lives in that configured shared drive, -1 My Drive (walk parents), -2 unknown shared drive
        const rootIdx = f.driveId ? (rootIds.includes(f.driveId) ? rootIds.indexOf(f.driveId) : -2) : -1;
        return publicFile(f, gd, user_ip, { rootIdx });
      }));
      return json(result);
    }
    if (command === 'id2path' && method === 'POST') {
      try {
        const body = await request.json();
        const ref = await openId(body.id);
        const found = await (gdList[ref.order] || gd).findPathById(ref.id);
        return found ? json({ path: `/${found[1]}:${found[0]}` }) : json({ path: null }, 404);
      } catch (_) {
        return json({ path: null, message: 'Invalid ID' }, 400);
      }
    }
    if (command === 'fallback' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      let ref;
      try { ref = await openId(body.id); } catch (_) { return json({ error: { message: 'Invalid ID' } }, 400); }
      const fgd = gdList[ref.order] || gd;
      if (body.type === 'folder') {
        const result = await fgd.listFolder(ref.id, body.page_token, Number(body.page_index) || 0);
        result.data.files = await Promise.all(result.data.files.map(f => publicFile(f, fgd, user_ip)));
        return json(result);
      }
      const item = await fgd.findItemById(ref.id);
      if (!item) return json({ error: { message: 'File not found' } }, 404);
      return json(await publicFile(item, fgd, user_ip));
    }
    if (command === 'quota' && method === 'GET') {
      const r = await gd.apiJSON('/about', { fields: 'storageQuota' });
      return r ? json(r) : json({ error: 'Failed to fetch quota' }, 502);
    }
    return redirect(`/${gd.order}:/`);
  }

  const filePath = rest;

  if (method === 'POST') {
    const body = await request.json().catch(() => ({}));
    if (filePath.endsWith('/')) {
      if (authConfig.enable_password_file_verify) {
        const pw = await gd.folderPassword(filePath);
        if (pw && !(await safeEqual(pw, String(body.password || '')))) return json({ error: { code: 401, message: 'Password required' } });
      }
      const result = await gd.listPath(filePath, body.page_token, Number(body.page_index) || 0);
      result.data.files = await Promise.all(result.data.files.map(f => publicFile(f, gd, user_ip)));
      return json(result);
    }
    const file = await gd.getFile(filePath);
    if (!file) return json({ error: { message: 'File not found' } }, 404);
    return json(await publicFile(file, gd, user_ip));
  }

  if (filePath.endsWith('/') || url.searchParams.has('a')) {
    return htmlResponse(shell({ page: filePath.endsWith('/') ? 'list' : 'file' }, { current: gd.order }));
  }

  // Direct path download, e.g. /0:/Movies/file.mp4
  if (gd.root.protect_file_link && authConfig.enable_login) {
    const s = await readSession(request, user_ip);
    if (!s.user) return htmlResponse(loginPage(), 401);
  }
  const file = await gd.getFile(filePath);
  if (!file) return messagePage('Not found', 'This file does not exist.', 404);
  return download(gd, file.id, request, url.searchParams.get('inline') === 'true', url.searchParams.get('fmt'));
}

addEventListener('fetch', event => {
  event.respondWith(
    handleRequest(event.request).catch(err => {
      console.error(err && err.stack ? err.stack : err);
      const msg = dev_mode ? String(err && err.message) : 'Something went wrong. Please try again.';
      if (event.request.method === 'POST') return json({ error: { message: msg } }, 500);
      return messagePage('Server error', msg, 500);
    })
  );
});
