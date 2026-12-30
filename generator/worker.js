// GDI Generator Worker
// Generates a configured, paste-ready worker.js for Google Drive Index.
// Build with `npm run build` → dist/generator.js (the worker template is embedded).

const GDI_VERSION = '3.0.0'; // set by the build script
const GDI_BUILD = 'dev'; // set by the build script
const WORKER_TEMPLATE = null; // @@WORKER_TEMPLATE@@ replaced with dist/worker.js by the build script
// Fallback for an unbuilt generator: a URL serving a built dist/worker.js (TEMPLATE_URL variable).
const WORKER_JS_URL = (typeof TEMPLATE_URL !== 'undefined' && TEMPLATE_URL) || '';

// Every configurable option of the worker. The form is built from this list and
// handleGenerate() validates against it, so the two can never drift apart.
//   k: key   t: where it goes (auth = authConfig, ui = uiConfig, player = player_config, const = top-level constant)
//   s: form section   type: bool | number | text | select | color | regions | asns | urls
const OPTIONS = [
  // Security & access
  { k: 'search_all_drives', t: 'auth', s: 'access', type: 'bool', d: true, label: 'Search all drives', help: 'Search every drive listed on this site, not only the current one.' },
  { k: 'direct_link_protection', t: 'auth', s: 'access', type: 'bool', d: false, label: 'Direct link protection', help: 'Only allow pages and downloads opened from this site. Stops hotlinking; copied links and external players ask to continue first.' },
  { k: 'disable_anonymous_download', t: 'auth', s: 'access', type: 'bool', d: false, label: 'Require sign-in for downloads', help: 'Download links also need a login session (when login is on).' },
  { k: 'enable_ip_lock', t: 'auth', s: 'access', type: 'bool', d: false, label: 'Lock download links to IP', help: 'A link only works from the IP address that opened the page.' },
  { k: 'enable_password_file_verify', t: 'auth', s: 'access', type: 'bool', d: false, label: 'Folder passwords (.password files)', help: 'Folders that contain a .password file, and everything inside them, ask for that password. Their files are left out of search.' },
  { k: 'enable_cors_file_down', t: 'auth', s: 'access', type: 'bool', d: false, label: 'Allow cross-site downloads (CORS)', help: 'Lets other websites fetch your files directly.' },
  { k: 'file_link_expiry', t: 'auth', s: 'access', type: 'number', d: 7, min: 1, max: 365, label: 'Download link lifetime (days)' },
  { k: 'cors_domain', t: 'auth', s: 'access', type: 'text', d: '*', label: 'API CORS origin', placeholder: '*', help: '* allows any site, or enter your own origin.' },
  { k: 'blocked_region', t: 'const', s: 'access', type: 'regions', d: '', label: 'Blocked countries', placeholder: 'e.g. IN, US', help: 'Two-letter country codes, separated by commas.' },
  { k: 'blocked_asn', t: 'const', s: 'access', type: 'asns', d: '', label: 'Blocked networks (ASN)', placeholder: 'e.g. 16509, 14618', help: 'Autonomous system numbers, separated by commas.' },
  // Login (shown inside the login section)
  { k: 'login_database', t: 'auth', s: 'login', type: 'select', d: 'Local', label: 'User database', options: [['Local', 'Users listed below'], ['KV', 'Cloudflare KV (needs ENV binding)'], ['D1', 'Cloudflare D1 (needs DB binding)']] },
  { k: 'single_session', t: 'auth', s: 'login', type: 'bool', d: false, label: 'One session per user', help: 'Signing in elsewhere signs out the old session. Needs the ENV KV binding.' },
  { k: 'ip_changed_action', t: 'auth', s: 'login', type: 'bool', d: false, label: 'Sign out when IP changes', help: 'Needs the ENV KV binding.' },
  { k: 'show_logout_button', t: 'ui', s: 'login', type: 'bool', d: true, label: 'Show sign-out button' },
  // Listing & downloads
  { k: 'files_list_page_size', t: 'auth', s: 'downloads', type: 'number', d: 100, min: 10, max: 1000, label: 'Files per page' },
  { k: 'search_result_list_page_size', t: 'auth', s: 'downloads', type: 'number', d: 100, min: 10, max: 1000, label: 'Search results per page' },
  { k: 'domains_for_dl', t: 'const', s: 'downloads', type: 'urls', d: '', label: 'Download domains', wide: true, placeholder: 'https://dl1.example.workers.dev\nhttps://dl2.example.workers.dev', help: 'One per line. Downloads and streams go through these Workers (deploy this same code on each). Leave empty to serve downloads from this site.' },
  // Branding
  { k: 'company_name', t: 'ui', s: 'branding', type: 'text', d: '', label: 'Footer name', placeholder: 'Defaults to the site name' },
  { k: 'company_link', t: 'ui', s: 'branding', type: 'text', d: '', label: 'Footer link', placeholder: 'https://example.com' },
  { k: 'contact_link', t: 'ui', s: 'branding', type: 'text', d: '', label: 'Contact link', placeholder: 'https://t.me/yourname', help: 'Adds a contact button to the top bar.' },
  { k: 'logo_image', t: 'ui', s: 'branding', type: 'bool', d: false, label: 'Logo is an image', help: 'On: the logo field is an image URL. Off: it is text.' },
  { k: 'logo_link_name', t: 'ui', s: 'branding', type: 'text', d: '', label: 'Logo text or image URL', placeholder: 'Defaults to the site name' },
  { k: 'logo_height', t: 'ui', s: 'branding', type: 'text', d: '28px', label: 'Logo height', placeholder: '28px' },
  { k: 'logo_width', t: 'ui', s: 'branding', type: 'text', d: '', label: 'Logo width', placeholder: 'auto' },
  { k: 'favicon', t: 'ui', s: 'branding', type: 'text', d: '', label: 'Favicon URL', placeholder: 'Built-in icon if empty' },
  { k: 'poster', t: 'ui', s: 'branding', type: 'text', d: '', label: 'Default video poster URL', placeholder: 'Optional' },
  { k: 'audioposter', t: 'ui', s: 'branding', type: 'text', d: '', label: 'Default audio cover URL', placeholder: 'Optional' },
  // Look & behaviour
  { k: 'theme', t: 'ui', s: 'ui', type: 'select', d: 'auto', label: 'Theme', options: [['auto', 'Auto (follow device)'], ['dark', 'Dark'], ['light', 'Light']] },
  { k: 'accent_color', t: 'ui', s: 'ui', type: 'color', d: '#6366f1', label: 'Accent colour' },
  { k: 'default_view', t: 'ui', s: 'ui', type: 'select', d: 'list', label: 'Default view', options: [['list', 'List'], ['grid', 'Grid']] },
  { k: 'display_size', t: 'ui', s: 'ui', type: 'bool', d: true, label: 'Show file sizes' },
  { k: 'display_time', t: 'ui', s: 'ui', type: 'bool', d: true, label: 'Show modified dates' },
  { k: 'display_download', t: 'ui', s: 'ui', type: 'bool', d: true, label: 'Download buttons in lists' },
  { k: 'allow_selecting_files', t: 'ui', s: 'ui', type: 'bool', d: true, label: 'Select files to copy links' },
  { k: 'render_head_md', t: 'ui', s: 'ui', type: 'bool', d: true, label: 'Show HEAD.md above folders' },
  { k: 'render_readme_md', t: 'ui', s: 'ui', type: 'bool', d: true, label: 'Show README.md below folders' },
  { k: 'fixed_header', t: 'ui', s: 'ui', type: 'bool', d: true, label: 'Sticky top bar' },
  { k: 'fixed_footer', t: 'ui', s: 'ui', type: 'bool', d: false, label: 'Sticky footer' },
  { k: 'hide_footer', t: 'ui', s: 'ui', type: 'bool', d: false, label: 'Hide footer' },
  { k: 'credit', t: 'ui', s: 'ui', type: 'bool', d: true, label: 'Show "Powered by GDI"' },
  { k: 'show_quota', t: 'ui', s: 'ui', type: 'bool', d: false, label: 'Show storage quota bar' },
  { k: 'debug_mode', t: 'ui', s: 'ui', type: 'bool', d: false, label: 'Debug panel', help: 'Shows a request log at the bottom of the page.' },
  // Media
  { k: 'player', t: 'player', s: 'player', type: 'select', d: 'movi', label: 'Video player', help: 'Movi switches the audio languages and subtitles stored inside MKV and MP4 files, and loads about 3 MB the first time. ArtPlayer is lighter and has many controls. It is also used for .m3u8 playlists and older browsers.', options: [['movi', 'Movi (recommended)'], ['artplayer', 'ArtPlayer'], ['plyr', 'Plyr'], ['videojs', 'Video.js'], ['dplayer', 'DPlayer'], ['jwplayer', 'JW Player'], ['native', 'Browser built-in']] },
  { k: 'subtitles', t: 'player', s: 'player', type: 'bool', d: true, label: 'Load subtitles from the folder', help: '.srt/.vtt/.ass files named like the video, e.g. Movie.en.srt and Movie.French.srt, become selectable tracks.' },
  { k: 'remember_position', t: 'player', s: 'player', type: 'bool', d: true, label: 'Resume where the visitor stopped', help: 'Saved in the visitor\'s browser.' },
  { k: 'artplayer_version', t: 'player', s: 'player', type: 'text', d: '5.4.0', label: 'ArtPlayer version' },
  { k: 'movi_version', t: 'player', s: 'player', type: 'text', d: '0.4.1', label: 'Movi version' },
  { k: 'plyr_io_version', t: 'player', s: 'player', type: 'text', d: '3.7.8', label: 'Plyr version' },
  { k: 'videojs_version', t: 'player', s: 'player', type: 'text', d: '8.12.0', label: 'Video.js version' },
  { k: 'jwplayer_version', t: 'player', s: 'player', type: 'text', d: '8.16.2', label: 'JW Player version' },
  { k: 'disable_player', t: 'ui', s: 'player', type: 'bool', d: false, label: 'Turn off audio/video players' },
  { k: 'disable_video_download', t: 'ui', s: 'player', type: 'bool', d: false, label: 'Hide download on video pages' },
  { k: 'disable_audio_download', t: 'ui', s: 'player', type: 'bool', d: false, label: 'Hide download on audio pages' },
];

function cleanOption(spec, raw) {
  const v = raw === undefined || raw === null ? spec.d : raw;
  switch (spec.type) {
    case 'bool': return typeof v === 'boolean' ? v : !!spec.d;
    case 'number': {
      const n = parseInt(v, 10);
      return Number.isFinite(n) ? Math.min(spec.max, Math.max(spec.min, n)) : spec.d;
    }
    case 'select': return spec.options.some(o => o[0] === v) ? v : spec.d;
    case 'color': return /^#[0-9a-f]{3,8}$/i.test(String(v)) ? String(v) : spec.d;
    case 'regions': return String(v || '').split(/[\s,]+/).map(x => x.trim().toUpperCase()).filter(x => /^[A-Z]{2}$/.test(x));
    case 'asns': return String(v || '').split(/[\s,]+/).map(x => parseInt(x.replace(/^AS/i, ''), 10)).filter(n => Number.isFinite(n) && n > 0);
    case 'urls': return String(v || '').split(/[\s,]+/).map(x => x.trim().replace(/\/+$/, '')).filter(x => /^https?:\/\/[^\s"'`<>]+$/.test(x));
    default: return String(v === undefined || v === null ? '' : v).trim().slice(0, 1000);
  }
}
const TOKEN_URL = 'https://www.googleapis.com/oauth2/v4/token';

addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders() });
  if (request.method === 'POST' && url.pathname === '/generate') return handleGenerate(request);
  return servePage(request);
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() },
  });
}

// ── SA JWT generation (mirrors main worker.js JSONWebToken logic) ──
async function generateSAJWT(saJson) {
  const iat = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: saJson.client_email,
    scope: 'https://www.googleapis.com/auth/drive',
    aud: 'https://oauth2.googleapis.com/token',
    exp: iat + 3600,
    iat,
  };
  const toB64Url = s => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  const encH = toB64Url(btoa(JSON.stringify(header)));
  const encP = toB64Url(btoa(JSON.stringify(payload)));
  const pemLines = saJson.private_key.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('---')).join('');
  const der = Uint8Array.from(atob(pemLines), c => c.charCodeAt(0)).buffer;
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(encH + '.' + encP));
  return encH + '.' + encP + '.' + toB64Url(btoa(String.fromCharCode(...new Uint8Array(sig))));
}

async function getAccessTokenForDetection(authMethod, clientId, clientSecret, refreshToken, saParsed) {
  if (authMethod === 'service_account') {
    const jwt = await generateSAJWT(saParsed);
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
    });
    const d = await r.json();
    return d.access_token || null;
  }
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }),
  });
  const d = await r.json();
  return d.access_token || null;
}

// Returns { id, type } where type is "root" | "folder" | "shared_drive"
// If id is "root", resolves it to the real root folder ID.
async function detectRootEntry(id, accessToken) {
  const h = { Authorization: 'Bearer ' + accessToken };
  if (id === 'root') {
    const r = await fetch('https://www.googleapis.com/drive/v3/files/root?fields=id', { headers: h });
    if (r.ok) {
      const d = await r.json();
      return { id: d.id, type: 'root' };
    }
    return { id, type: 'root' };
  }
  // Check if it's a Shared Drive
  const r = await fetch(`https://www.googleapis.com/drive/v3/drives/${id}`, { headers: h });
  if (r.ok) return { id, type: 'shared_drive' };
  // Otherwise it's a user-drive folder
  return { id, type: 'folder' };
}

// Generates the worker code. Runs in the generator worker and, for the
// GitHub Pages build, in the browser (no server needed).
async function handleGenerate(request) {
  let body;
  try { body = await request.json(); } catch (_) { return { error: 'Invalid request body.' }; }
  const data = await generateWorker(body);
  return json(data, data.error ? (data.status || 400) : 200);
}

async function generateWorker(body) {
  try {
    const { client_id, client_secret, auth_code, refresh_token: directToken, auth_method, service_account_json } = body;

    const isSA = auth_method === 'service_account';
    let refresh_token = '';
    let sa_parsed = null;

    if (isSA) {
      // Service Account — no token exchange needed
      if (!service_account_json) return { error: 'Service Account JSON is required.' };
      try {
        sa_parsed = typeof service_account_json === 'string' ? JSON.parse(service_account_json) : service_account_json;
      } catch (e) {
        return { error: 'Invalid Service Account JSON. Make sure you pasted the full contents of the key file.' };
      }
    } else {
      // OAuth — exchange auth code or use direct refresh token
      if (!client_id || !client_secret) return { error: 'Client ID and Client Secret are required.' };
      refresh_token = directToken || '';
      if (!refresh_token) {
        if (!auth_code) return { error: 'Auth code or refresh token is required.' };
        const tokenResp = await fetch(TOKEN_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code: auth_code,
            client_id,
            client_secret,
            redirect_uri: 'http://localhost',
            grant_type: 'authorization_code',
          }),
        });
        const tokenData = await tokenResp.json();
        if (tokenData.error) return { error: tokenData.error_description || tokenData.error };
        if (!tokenData.refresh_token) return { error: 'No refresh_token received. Make sure you use a fresh auth code — each code can only be used once.' };
        refresh_token = tokenData.refresh_token;
      }
    }

    // Worker template: embedded at build time, or fetched from TEMPLATE_URL
    let code = WORKER_TEMPLATE;
    if (!code) {
      if (!WORKER_JS_URL) return { ...{ error: 'No worker template. Build the generator with "npm run build" or set TEMPLATE_URL.' }, status: 500 };
      const templateResp = await fetch(WORKER_JS_URL);
      if (!templateResp.ok) return { ...{ error: 'Failed to fetch worker template. Try again in a moment.' }, status: 500 };
      code = await templateResp.text();
    }

    // Build roots and users
    let roots = (body.roots || []).length > 0 ? body.roots : [{ id: 'root', name: 'My Drive', protect_file_link: false }];
    const users = (body.users || []).filter(u => u.username).length > 0
      ? body.users.filter(u => u.username)
      : [{ username: 'admin', password: 'change-this' }];

    // Auto-detect and embed the type of each root, using the credentials that drive will run with:
    // its own when it has them (OAuth first, like the worker), otherwise the global ones.
    const globalToken = getAccessTokenForDetection(
      isSA ? 'service_account' : 'oauth', client_id, client_secret, refresh_token, sa_parsed
    ).catch(() => null);
    const tokenForRoot = root => {
      if (root.client_id && root.client_secret && root.refresh_token) {
        return getAccessTokenForDetection('oauth', root.client_id, root.client_secret, root.refresh_token);
      }
      if (root.service_account_json) {
        const sa = root.service_account_json;
        return getAccessTokenForDetection('service_account', '', '', '', typeof sa === 'string' ? JSON.parse(sa) : sa);
      }
      return globalToken;
    };
    roots = await Promise.all(roots.map(async (root) => {
      try {
        const accessToken = await tokenForRoot(root);
        if (!accessToken) return root;
        const detected = await detectRootEntry(root.id, accessToken);
        return { ...root, id: detected.id, type: detected.type };
      } catch (_) {
        return root;
      }
    }));

    // Normalize per-drive credentials: strip empty strings so they don't override global creds
    roots = roots.map(r => {
      const out = { id: r.id, name: r.name, protect_file_link: !!r.protect_file_link };
      if (r.type) out.type = r.type;
      // Per-drive OAuth
      if (r.client_id && r.client_secret && r.refresh_token) {
        out.client_id = r.client_id;
        out.client_secret = r.client_secret;
        out.refresh_token = r.refresh_token;
      }
      // Per-drive Service Account
      if (r.service_account_json) {
        try {
          const saParsedDrive = typeof r.service_account_json === 'string' ? JSON.parse(r.service_account_json) : r.service_account_json;
          out.service_account = true;
          out.service_account_json = saParsedDrive;
        } catch (_) {}
      }
      return out;
    });

    // Validate every option against the schema
    const opts = {};
    for (const spec of OPTIONS) opts[spec.k] = cleanOption(spec, (body.options || {})[spec.k]);
    const pick = t => Object.fromEntries(OPTIONS.filter(o => o.t === t).map(o => [o.k, opts[o.k]]));

    const authConfig = {
      siteName: String(body.site_name || 'Google Drive Index').slice(0, 200),
      client_id: isSA ? '' : (client_id || ''),
      client_secret: isSA ? '' : (client_secret || ''),
      refresh_token: isSA ? '' : refresh_token,
      service_account: isSA,
      service_account_json: '__RANDOMSA__',
      ...pick('auth'),
      enable_login: !!body.enable_login,
      enable_signup: false,
      enable_social_login: !!body.enable_social_login,
      google_client_id_for_login: body.google_client_id_for_login || '',
      google_client_secret_for_login: body.google_client_secret_for_login || '',
      redirect_domain: String(body.redirect_domain || '').replace(/\/+$/, ''),
      login_days: Math.min(365, Math.max(1, parseInt(body.login_days) || 7)),
      users_list: body.enable_login ? users : [{ username: 'admin', password: 'change-this' }],
      roots,
    };

    const uiConfig = {
      ...pick('ui'),
      version: GDI_VERSION,
      copyright_year: '__CURRENT_YEAR__',
      second_domain_for_dl: opts.domains_for_dl.length > 0,
      downloaddomain: '__DOMAIN_FOR_DL__',
    };
    const playerConfig = pick('player');

    let configStr = JSON.stringify(authConfig, null, 2)
      .replace('"__RANDOMSA__"', 'randomserviceaccount');

    let uiConfigStr = JSON.stringify(uiConfig, null, 2)
      .replace('"__CURRENT_YEAR__"', 'new Date().getFullYear()')
      .replace('"__DOMAIN_FOR_DL__"', 'domain_for_dl');

    // Replacements are functions so that "$" in passwords and secrets is kept as typed.
    // Replace entire authConfig block
    code = code.replace(/const authConfig = \{[\s\S]*?\n\};/, () => `const authConfig = ${configStr};`);

    // Replace entire uiConfig and player_config blocks
    code = code.replace(/const uiConfig = \{[\s\S]*?\n\};/, () => `const uiConfig = ${uiConfigStr};`);
    code = code.replace(/const player_config = \{[\s\S]*?\n\};/, () => `const player_config = ${JSON.stringify(playerConfig, null, 2)};`);

    // Top-level constants
    code = code.replace(/const blocked_region = \[[^\]]*\];/, () => `const blocked_region = ${JSON.stringify(opts.blocked_region)};`);
    code = code.replace(/const blocked_asn = \[[^\]]*\];/, () => `const blocked_asn = ${JSON.stringify(opts.blocked_asn)};`);
    if (opts.domains_for_dl.length) code = code.replace(/const domains_for_dl = \[[^\]]*\];/, () => `const domains_for_dl = ${JSON.stringify(opts.domains_for_dl)};`);

    // Inject service account JSON into serviceaccounts array
    if (isSA && sa_parsed) {
      code = code.replace(
        /const serviceaccounts = \[\];/,
        () => `const serviceaccounts = [${JSON.stringify(sa_parsed, null, 2)}];`
      );
    }

    // Replace encryption keys (hex only)
    const hex = k => /^[0-9a-f]{32,128}$/i.test(k || '') ? k : '';
    if (hex(body.crypto_key)) code = code.replace(/const crypto_base_key = [^;]*;/, () => `const crypto_base_key = "${hex(body.crypto_key)}";`);
    if (hex(body.hmac_key)) code = code.replace(/const hmac_base_key = [^;]*;/, () => `const hmac_base_key = "${hex(body.hmac_key)}";`);

    // Ensure production mode
    code = code.replace(/const environment = '.*?';/, "const environment = 'production';");

    return { success: true, code, refresh_token: isSA ? null : refresh_token };
  } catch (err) {
    return { ...{ error: 'Server error: ' + err.message }, status: 500 };
  }
}

// ── Page icons (Lucide-style line icons) ──
const GEN_ICONS = {
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65S8.93 17.38 9 18v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>',
  google: '<path d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.3c1.9-1.8 3-4.4 3-7.5Z"/><path d="M12 22c2.7 0 5-.9 6.8-2.4l-3.3-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.8v2.6A10 10 0 0 0 12 22Z"/><path d="M6.2 13.7a6 6 0 0 1 0-3.8V7.3H2.8a10 10 0 0 0 0 9Z"/><path d="M12 6c1.5 0 2.9.5 4 1.5l3-3A10 10 0 0 0 2.8 7.3l3.4 2.6C7 7.8 9.3 6 12 6Z"/>',
  key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  drive: '<path d="M22 12H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><path d="M6 16h.01M10 16h.01"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  expand: '<path d="m21 21-6-6m6 6v-4.8m0 4.8h-4.8M3 16.2V21m0 0h4.8M3 21l6-6M21 7.8V3m0 0h-4.8M21 3l-6 6M3 7.8V3m0 0h4.8M3 3l6 6"/>',
  sparkles: '<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.13-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.13a.5.5 0 0 1 .96 0L14.06 8.5a2 2 0 0 0 1.44 1.44l6.13 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.13a.5.5 0 0 1-.96 0z"/><path d="M20 3v4M22 5h-4"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  trash: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  tag: '<path d="M12.59 2.59A2 2 0 0 0 11.17 2H4a2 2 0 0 0-2 2v7.17a2 2 0 0 0 .59 1.42l8.7 8.7a2.43 2.43 0 0 0 3.42 0l6.58-6.58a2.43 2.43 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  palette: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.13-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2z"/>',
  play: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="m10 9 5 3-5 3z"/>',
};
function I(name, cls) {
  return '<svg class="i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (GEN_ICONS[name] || '') + '</svg>';
}
const FOLD_SECTIONS = [
  ['access', 'shield', 'Security & access', 'Who can open files and how download links behave'],
  ['downloads', 'zap', 'Listing & downloads', 'Page sizes and extra download domains'],
  ['branding', 'tag', 'Branding', 'Logo, footer, contact link and artwork'],
  ['ui', 'palette', 'Look & behaviour', 'Theme, accent colour, layout and display'],
  ['player', 'play', 'Media players', 'Video player, subtitles and download buttons'],
];
function foldsHtml() {
  const escH = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return FOLD_SECTIONS.map(([id, icon, title, sub]) => {
    const n = OPTIONS.filter(o => o.s === id).length;
    return '<div class="fold"><button type="button" class="fold-head opt-trig" onclick="toggleSec(\'sec-' + id + '\', this)">'
      + '<span class="fi">' + I(icon, 'sm') + '</span><span><b>' + escH(title) + '</b><small>' + escH(sub) + '</small></span>'
      + '<span class="badge count">' + n + ' options</span><span class="caret closed">' + I('down', 'sm') + '</span></button>'
      + '<div id="sec-' + id + '" class="fold-body" style="display:none;"><div class="grid" id="opt-' + id + '"></div></div></div>';
  }).join('\n      ');
}

async function servePage(request) {
  const origin = new URL(request.url).origin;

  const optionsJson = JSON.stringify(OPTIONS).replace(/</g, '\\u003c');
  const FOLDS = foldsHtml();
  const CLIENT_ICONS = JSON.stringify(Object.fromEntries(['x', 'down', 'check', 'copy', 'plus', 'moon', 'sun'].map(k => [k, I(k, 'sm')]))).replace(/</g, '\\u003c');
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <title>GDI Generator — Google Drive Index v${GDI_VERSION}</title>
  <meta name="description" content="Generate a ready-to-paste Cloudflare Worker for Google Drive Index.">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%236366f1'/%3E%3Cpath d='M9 22V10h7l2 2h5v10z' fill='white'/%3E%3C/svg%3E">
  <script>
    (function () { var t = localStorage.getItem('gdi-gen-theme'); if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; document.documentElement.dataset.theme = t; })();
  </script>
  <style>
    :root {
      --accent: #6366f1; --accent-2: #8b5cf6; --green: #10b981; --red: #ef4444; --amber: #f59e0b;
      --radius: 14px; --radius-sm: 10px;
      --font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
      --bg: #f6f7fb; --surface: #fff; --surface-2: #f1f3f8; --surface-hover: #eef0f7; --border: #e4e7ef;
      --text: #111827; --muted: #6b7280; --topbar: rgba(255,255,255,.78);
      --shadow: 0 1px 2px rgba(16,24,40,.04), 0 4px 16px rgba(16,24,40,.06);
      --accent-soft: color-mix(in srgb, var(--accent) 12%, transparent);
      --accent-text: color-mix(in srgb, var(--accent) 80%, #000);
      --green-soft: color-mix(in srgb, var(--green) 12%, transparent);
      color-scheme: light;
    }
    :root[data-theme="dark"] {
      --bg: #0b0d12; --surface: #12151c; --surface-2: #181c25; --surface-hover: #1c2130; --border: #242a36;
      --text: #e8eaf0; --muted: #8b93a7; --topbar: rgba(11,13,18,.72);
      --shadow: 0 1px 2px rgba(0,0,0,.3), 0 4px 16px rgba(0,0,0,.25);
      --accent-soft: color-mix(in srgb, var(--accent) 20%, transparent);
      --accent-text: color-mix(in srgb, var(--accent) 65%, #fff);
      --green-soft: color-mix(in srgb, var(--green) 16%, transparent);
      color-scheme: dark;
    }
    *, *::before, *::after { box-sizing: border-box; }
    html { scroll-behavior: smooth; scroll-padding-top: 76px; }
    body { margin: 0; font: 14px/1.55 var(--font); color: var(--text); -webkit-font-smoothing: antialiased;
      background: radial-gradient(1100px 560px at 0% -10%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 60%),
                  radial-gradient(900px 500px at 100% 0%, color-mix(in srgb, var(--accent-2) 10%, transparent), transparent 55%), var(--bg);
      background-attachment: fixed; }
    a { color: var(--accent-text); text-decoration: none; }
    a:hover { text-decoration: underline; }
    code { font-family: var(--mono); font-size: .88em; background: var(--surface-2); border: 1px solid var(--border); padding: 1px 6px; border-radius: 6px; }
    button, input, select, textarea { font: inherit; color: inherit; }
    .i { width: 18px; height: 18px; flex: none; }
    .i.sm { width: 15px; height: 15px; }
    [hidden] { display: none !important; }

    /* Top bar */
    .topbar { position: sticky; top: 0; z-index: 20; background: var(--topbar); backdrop-filter: saturate(1.6) blur(14px); -webkit-backdrop-filter: saturate(1.6) blur(14px); border-bottom: 1px solid var(--border); }
    .topbar-in { max-width: 1120px; margin: 0 auto; padding: 0 20px; height: 60px; display: flex; align-items: center; gap: 12px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 650; font-size: 15px; color: var(--text); }
    .brand:hover { text-decoration: none; }
    .logo { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; color: #fff; background: linear-gradient(135deg, var(--accent), var(--accent-2)); box-shadow: 0 4px 14px color-mix(in srgb, var(--accent) 35%, transparent); }
    .chip { font-size: 11.5px; font-weight: 600; padding: 2px 9px; border-radius: 999px; background: var(--accent-soft); color: var(--accent-text); }
    .spacer { flex: 1; }
    .icon-btn { width: 36px; height: 36px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); display: inline-grid; place-items: center; cursor: pointer; color: var(--muted); transition: .15s; }
    .icon-btn:hover { color: var(--text); background: var(--surface-hover); text-decoration: none; }

    /* Layout */
    .page { max-width: 1120px; margin: 0 auto; padding: 28px 20px 60px; display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 28px; }
    .hero { grid-column: 1 / -1; padding: 8px 0 4px; }
    .hero h1 { margin: 0 0 6px; font-size: clamp(24px, 3.2vw, 32px); letter-spacing: -.02em; line-height: 1.2; }
    .hero h1 span { background: linear-gradient(90deg, var(--accent), var(--accent-2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .hero p { margin: 0; color: var(--muted); font-size: 15px; max-width: 640px; }
    .pills { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
    .pill { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--muted); background: var(--surface); border: 1px solid var(--border); border-radius: 999px; padding: 4px 11px; }
    .pill .i { color: var(--green); }
    .steps { position: sticky; top: 84px; align-self: start; display: flex; flex-direction: column; gap: 2px; }
    .steps a { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; color: var(--muted); font-weight: 500; }
    .steps a:hover { background: var(--surface-hover); color: var(--text); text-decoration: none; }
    .steps a.on { background: var(--surface); color: var(--text); box-shadow: var(--shadow); }
    .steps b { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 11.5px; background: var(--surface-2); border: 1px solid var(--border); flex: none; }
    .steps a.on b { background: var(--accent); border-color: var(--accent); color: #fff; }
    .main { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
    @media (max-width: 860px) { .page { grid-template-columns: 1fr; } .steps { display: none; } }

    /* Cards */
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow); padding: 22px; }
    .card-head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 18px; }
    .num { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; font-weight: 700; font-size: 13px; color: #fff; background: linear-gradient(135deg, var(--accent), var(--accent-2)); flex: none; }
    .num.ok { background: var(--green); }
    .card-head h2 { margin: 0; font-size: 16.5px; letter-spacing: -.01em; }
    .card-head p { margin: 2px 0 0; color: var(--muted); font-size: 13px; }
    .card-head .tail { margin-left: auto; display: flex; align-items: center; gap: 10px; }
    .sub { margin-top: 22px; padding-top: 18px; border-top: 1px solid var(--border); }
    .sub-head { display: flex; align-items: center; gap: 8px; font-weight: 600; margin-bottom: 10px; }
    .sub-head .i { color: var(--accent); }
    .sub-head .tail { margin-left: auto; display: flex; align-items: center; gap: 10px; font-weight: 400; }
    .badge { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: var(--surface-2); color: var(--muted); border: 1px solid var(--border); }
    .badge.req { background: var(--accent-soft); color: var(--accent-text); border-color: transparent; }
    .badge.auto { background: var(--green-soft); color: var(--green); border-color: transparent; }

    /* Choice tiles */
    .choices { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
    .choice { position: relative; text-align: left; display: flex; gap: 14px; padding: 16px; border-radius: 12px; border: 1.5px solid var(--border); background: var(--surface); cursor: pointer; transition: .15s; }
    .choice:hover { border-color: color-mix(in srgb, var(--accent) 50%, var(--border)); background: var(--surface-hover); }
    .choice.active { border-color: var(--accent); background: var(--accent-soft); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 14%, transparent); }
    .choice .ci { width: 40px; height: 40px; border-radius: 11px; display: grid; place-items: center; background: var(--surface-2); color: var(--accent); flex: none; }
    .choice.active .ci { background: var(--accent); color: #fff; }
    .choice b { display: block; font-size: 14px; margin-bottom: 2px; }
    .choice span { color: var(--muted); font-size: 12.5px; line-height: 1.5; }
    .choice .tick { position: absolute; top: 12px; right: 12px; color: var(--accent); opacity: 0; }
    .choice.active .tick { opacity: 1; }

    /* Forms */
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 16px; }
    .grid.g3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .grid .wide { grid-column: 1 / -1; }
    @media (max-width: 640px) { .grid, .grid.g3 { grid-template-columns: 1fr; } .card { padding: 18px; } }
    .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .field > label, .label { font-size: 12.5px; font-weight: 600; color: var(--text); }
    .req { color: var(--red); }
    .hint { font-size: 12px; color: var(--muted); line-height: 1.5; }
    .input { width: 100%; padding: 9px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface-2); outline: none; transition: border-color .15s, box-shadow .15s, background .15s; font-size: 13.5px; }
    .input::placeholder { color: color-mix(in srgb, var(--muted) 75%, transparent); }
    .input:focus { border-color: var(--accent); background: var(--surface); box-shadow: 0 0 0 3px var(--accent-soft); }
    textarea.input { resize: vertical; min-height: 84px; }
    .mono { font-family: var(--mono); font-size: 12px; }
    select.input { appearance: none; padding-right: 34px; cursor: pointer; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%238b93a7' stroke-width='2' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 10px center; }
    input[type="color"].input { padding: 4px; height: 40px; cursor: pointer; }
    .key { display: flex; gap: 8px; }
    .key .input { font-family: var(--mono); font-size: 12px; color: var(--green); }

    /* Switch */
    .switch { appearance: none; -webkit-appearance: none; width: 38px; height: 22px; border-radius: 999px; background: var(--border); position: relative; cursor: pointer; transition: background .2s; flex: none; margin: 0; }
    .switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.3); transition: transform .2s cubic-bezier(.2,.8,.2,1); }
    .switch:checked { background: var(--accent); }
    .switch:checked::after { transform: translateX(16px); }
    .switch:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .toggle { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface-2); cursor: pointer; }
    .toggle:hover { border-color: color-mix(in srgb, var(--accent) 40%, var(--border)); }
    .toggle b { display: block; font-size: 13px; font-weight: 600; }
    .toggle small { display: block; color: var(--muted); font-size: 12px; margin-top: 2px; line-height: 1.45; }
    .check { width: 16px; height: 16px; accent-color: var(--accent); cursor: pointer; }

    /* Buttons */
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 8px 14px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); font-weight: 550; font-size: 13px; cursor: pointer; transition: .15s; white-space: nowrap; color: var(--text); }
    .btn:hover { background: var(--surface-hover); border-color: color-mix(in srgb, var(--accent) 35%, var(--border)); text-decoration: none; }
    .btn:disabled { opacity: .6; cursor: progress; }
    .btn.sm { padding: 6px 11px; font-size: 12.5px; }
    .btn.primary { background: linear-gradient(135deg, var(--accent), var(--accent-2)); border-color: transparent; color: #fff; box-shadow: 0 6px 18px color-mix(in srgb, var(--accent) 32%, transparent); }
    .btn.primary:hover { filter: brightness(1.06); }
    .btn.big { width: 100%; padding: 14px; font-size: 15px; border-radius: 12px; }
    .btn.danger:hover { color: var(--red); border-color: color-mix(in srgb, var(--red) 40%, var(--border)); }
    .btn-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }

    /* Callouts */
    .note { border-radius: 12px; padding: 12px 14px; font-size: 13px; line-height: 1.6; background: var(--accent-soft); border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent); }
    .note.ok { background: var(--green-soft); border-color: color-mix(in srgb, var(--green) 30%, transparent); }
    .note ol { margin: 6px 0 0; padding-left: 20px; }
    .note li { margin: 3px 0; }
    .msg-err { color: var(--red); font-size: 12.5px; display: flex; gap: 6px; align-items: center; }
    .msg-ok { color: var(--green); font-size: 12.5px; display: flex; gap: 6px; align-items: center; font-weight: 600; }
    .spin { width: 16px; height: 16px; border: 2px solid color-mix(in srgb, var(--accent) 25%, transparent); border-top-color: var(--accent); border-radius: 50%; animation: spin .7s linear infinite; display: inline-block; vertical-align: middle; }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* Collapsible */
    .fold { border: 1px solid var(--border); border-radius: 12px; background: var(--surface); overflow: hidden; }
    .fold + .fold { margin-top: 10px; }
    .fold-head { width: 100%; display: flex; align-items: center; gap: 12px; padding: 13px 14px; border: 0; background: none; cursor: pointer; text-align: left; }
    .fold-head:hover { background: var(--surface-hover); }
    .fold-head .fi { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; background: var(--accent-soft); color: var(--accent-text); flex: none; }
    .fold-head b { display: block; font-size: 13.5px; }
    .fold-head small { display: block; color: var(--muted); font-size: 12px; }
    .fold-head .count { margin-left: auto; }
    .caret { transition: transform .2s; color: var(--muted); display: inline-flex; }
    .caret.closed { transform: rotate(-90deg); }
    .fold-body { padding: 4px 14px 16px; }
    .link-btn { display: inline-flex; align-items: center; gap: 6px; border: 0; background: none; padding: 0; color: var(--accent-text); font-weight: 550; font-size: 13px; cursor: pointer; }
    .link-btn:hover { text-decoration: underline; }

    /* Drive and user rows */
    .row-item { position: relative; border: 1px solid var(--border); background: var(--surface-2); border-radius: 12px; padding: 14px 46px 14px 14px; margin-bottom: 10px; }
    .del-btn { position: absolute; top: 10px; right: 10px; width: 28px; height: 28px; border-radius: 8px; border: 0; background: none; color: var(--muted); cursor: pointer; display: grid; place-items: center; }
    .del-btn:hover { color: var(--red); background: color-mix(in srgb, var(--red) 12%, transparent); }
    .drive-grid { display: grid; grid-template-columns: 1fr 1fr auto; gap: 12px; align-items: end; }
    @media (max-width: 640px) { .drive-grid { grid-template-columns: 1fr; } }
    .inline-switch { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--muted); padding-bottom: 9px; cursor: pointer; white-space: nowrap; }
    .panel { margin-top: 12px; padding: 14px; border-radius: 12px; border: 1px dashed var(--border); background: var(--surface-2); }
    .discover-list { display: grid; gap: 6px; margin: 8px 0; max-height: 260px; overflow: auto; }
    .discover-list label { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 9px; background: var(--surface); border: 1px solid var(--border); cursor: pointer; font-size: 13px; }
    .discover-list code { margin-left: auto; font-size: 11px; color: var(--muted); }

    /* Output */
    .code-wrap { position: relative; border-radius: 12px; overflow: hidden; border: 1px solid var(--border); background: #0d1117; }
    .code-bar { display: flex; align-items: center; gap: 8px; padding: 9px 12px; background: #161b22; border-bottom: 1px solid #262c36; color: #8b949e; font-size: 12px; font-family: var(--mono); }
    .code-bar .dots { display: flex; gap: 6px; margin-right: 6px; }
    .code-bar .dots i { width: 10px; height: 10px; border-radius: 50%; background: #3a404b; display: block; }
    .code-bar .btn { margin-left: auto; background: #21262d; border-color: #30363d; color: #e6edf3; }
    .code-bar .btn:hover { background: #30363d; }
    pre.code { margin: 0; padding: 16px; max-height: 440px; overflow: auto; }
    pre.code code { background: none; border: 0; padding: 0; color: #c9d1d9; font-size: 12px; line-height: 1.6; white-space: pre-wrap; word-break: break-all; }
    .token-box { font-family: var(--mono); font-size: 12px; color: var(--green); background: var(--green-soft); border-radius: 10px; padding: 10px 12px; word-break: break-all; margin-top: 6px; }
    .deploy { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 16px 0; }
    .deploy div { border: 1px solid var(--border); border-radius: 12px; padding: 12px; background: var(--surface-2); font-size: 12.5px; color: var(--muted); }
    .deploy b { display: block; color: var(--text); font-size: 13px; margin-bottom: 2px; }
    @media (max-width: 640px) { .deploy { grid-template-columns: 1fr; } }
    .gen-card { position: sticky; bottom: 14px; z-index: 5; padding: 14px; display: flex; flex-direction: column; gap: 8px; background: color-mix(in srgb, var(--surface) 88%, transparent); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }
    .loading { display: flex; align-items: center; justify-content: center; gap: 10px; color: var(--muted); font-size: 13px; }
    footer { grid-column: 1 / -1; text-align: center; color: var(--muted); font-size: 12.5px; padding-top: 10px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
  </style>
</head>
<body>
<header class="topbar">
  <div class="topbar-in">
    <a class="brand" href="./"><span class="logo">${I('folder')}</span>GDI Generator</a>
    <span class="chip" title="The first line of the generated code and your site's footer show the same build">v${GDI_VERSION} · build ${GDI_BUILD}</span>
    <span class="spacer"></span>
    <a class="icon-btn" href="https://github.com/Humanpredator/Google-Drive-Index" target="_blank" rel="noopener" title="Source on GitHub">${I('github')}</a>
    <button class="icon-btn" type="button" id="theme-btn" onclick="toggleTheme()" title="Toggle theme">${I('moon')}</button>
  </div>
</header>

<div class="page">
  <section class="hero">
    <h1>Build your <span>Google Drive Index</span> worker</h1>
    <p>Fill in the steps below, then copy the generated <code>worker.js</code> into a Cloudflare Worker. It's one file with nothing else to host.</p>
    <div class="pills">
      <span class="pill">${I('check', 'sm')}One paste-ready file</span>
      <span class="pill">${I('check', 'sm')}Credentials are never stored</span>
      <span class="pill">${I('check', 'sm')}Every option in one place</span>
    </div>
  </section>

  <nav class="steps" id="steps">
    <a href="#step-auth"><b>1</b>Access method</a>
    <a href="#step-creds"><b>2</b>Credentials</a>
    <a href="#step-site"><b>3</b>Site &amp; drives</a>
    <a href="#step-security"><b>4</b>Security &amp; login</a>
    <a href="#step-options"><b>5</b>More options</a>
    <a href="#step-generate"><b>6</b>Generate</a>
  </nav>

  <main class="main">

    <!-- 1. Access method -->
    <section class="card" id="step-auth">
      <div class="card-head"><span class="num">1</span><div><h2>Access method</h2><p>How should your index read Google Drive?</p></div></div>
      <div class="choices" id="method-cards">
        <button type="button" class="choice active" id="card-oauth" onclick="setMethod('oauth')">
          <span class="ci">${I('user')}</span>
          <div><b>Personal account (OAuth)</b><span>Your own Google Drive. Needs a Client ID, Client Secret and a one-time sign-in.</span></div>
          <span class="tick">${I('check', 'sm')}</span>
        </button>
        <button type="button" class="choice" id="card-sa" onclick="setMethod('service_account')">
          <span class="ci">${I('bot')}</span>
          <div><b>Service account</b><span>Best for Shared Drives. Paste a JSON key; no browser sign-in needed.</span></div>
          <span class="tick">${I('check', 'sm')}</span>
        </button>
      </div>
    </section>

    <!-- 2. Credentials -->
    <section class="card" id="step-creds">
      <div class="card-head"><span class="num">2</span><div><h2>Google credentials</h2><p id="creds-subtitle">Enter your OAuth credentials and authorize access to your drive.</p></div></div>

      <div id="oauth-section">
        <div class="note" style="margin-bottom:16px;">
          <b>First time? Quick setup</b>
          <ol>
            <li>Open <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Google Cloud Console → Credentials</a> and create a project if needed.</li>
            <li><b>Create credentials → OAuth client ID</b>. If asked, set up the consent screen (External, scope <code>https://www.googleapis.com/auth/drive</code>, add yourself as a test user).</li>
            <li>Application type <b>Web application</b>, redirect URI <code>http://localhost</code>.</li>
            <li>Paste the Client ID and Secret below and click <b>Sign in with Google</b>.</li>
            <li>Google then shows an error page, which is expected. Copy the <b>full URL</b> from the address bar into the field below.</li>
          </ol>
        </div>
        <div class="grid">
          <div class="field"><label for="f-client-id">Client ID <span class="req">*</span></label><input type="text" class="input" id="f-client-id" placeholder="xxxxxxxxxx.apps.googleusercontent.com" autocomplete="off" spellcheck="false"></div>
          <div class="field"><label for="f-client-secret">Client Secret <span class="req">*</span></label><input type="text" class="input" id="f-client-secret" placeholder="GOCSPX-XXXXXXXX" autocomplete="off" spellcheck="false"></div>
        </div>
        <div class="btn-row" style="margin:14px 0;">
          <button class="btn" type="button" onclick="openAuthWindow()">${I('google', 'sm')}Sign in with Google</button>
          <span id="auth-err" class="msg-err" style="display:none;"></span>
        </div>
        <div class="field">
          <label for="f-auth-code">Redirect URL from your browser <span class="req">*</span></label>
          <input type="text" class="input mono" id="f-auth-code" placeholder="http://localhost/?code=4/0AX…  (or just the code)" autocomplete="off" spellcheck="false">
          <span class="hint">Paste the whole URL Google sent you to, or only the <code>code=</code> value.</span>
        </div>
        <div class="btn-row" style="margin-top:12px;">
          <button class="btn sm" type="button" onclick="fetchRefreshToken()" id="fetch-rt-btn">${I('key', 'sm')}Get refresh token</button>
          <span id="fetch-rt-spinner" style="display:none;" class="loading"><span class="spin"></span>Exchanging code…</span>
          <span id="fetch-rt-err" class="msg-err" style="display:none;"></span>
          <span id="fetch-rt-ok" class="msg-ok" style="display:none;">${I('check', 'sm')}Refresh token saved below.</span>
        </div>
        <div style="margin-top:16px;">
          <button type="button" class="link-btn" onclick="toggleSec('already-have-token', this)"><span class="caret closed">${I('down', 'sm')}</span>Already have a refresh token?</button>
          <div id="already-have-token" style="display:none;margin-top:10px;" class="field">
            <label for="f-refresh-token">Refresh token</label>
            <input type="text" class="input mono" id="f-refresh-token" placeholder="1//0gXXXXXXXX" autocomplete="off" spellcheck="false">
            <span class="hint">When this is filled in, the redirect URL above is ignored.</span>
          </div>
        </div>
      </div>

      <div id="sa-section" style="display:none;">
        <div class="note" style="margin-bottom:16px;">
          <b>Set up a service account</b>
          <ol>
            <li>Open <a href="https://console.cloud.google.com/iam-admin/serviceaccounts" target="_blank" rel="noopener">Google Cloud Console → Service Accounts</a> and create one (any name).</li>
            <li>Open it → <b>Keys → Add key → Create new key → JSON</b>, and download the file.</li>
            <li>Paste the whole file below.</li>
            <li>Share your drive or Shared Drive with the <code>client_email</code> from that file.</li>
          </ol>
        </div>
        <div class="field">
          <label for="f-sa-json">Service account JSON key <span class="req">*</span></label>
          <textarea class="input mono" id="f-sa-json" rows="9" spellcheck="false" placeholder='{&#10;  "type": "service_account",&#10;  "project_id": "…",&#10;  "private_key": "-----BEGIN PRIVATE KEY-----\\n…",&#10;  "client_email": "name@project.iam.gserviceaccount.com"&#10;}'></textarea>
          <span class="hint">${I('shield', 'sm')} Used only to generate your code. It's never logged or stored.</span>
        </div>
      </div>
    </section>

    <!-- 3. Site & drives -->
    <section class="card" id="step-site">
      <div class="card-head"><span class="num">3</span><div><h2>Site &amp; drives</h2><p>Name your index and choose which drives it shows.</p></div></div>
      <div class="field">
        <label for="f-site-name">Site name</label>
        <input type="text" class="input" id="f-site-name" value="Google Drive Index" placeholder="My Drive Index">
      </div>
      <div class="sub">
        <div class="sub-head">${I('drive', 'sm')}Drives<span class="tail"><span class="badge req">At least one</span></span></div>
        <div id="drives-list"></div>
        <div class="btn-row">
          <button class="btn sm" type="button" onclick="addDrive()">${I('plus', 'sm')}Add drive</button>
          <button class="btn sm" type="button" onclick="toggleDiscoverSection()">${I('search', 'sm')}Find my Shared Drives</button>
        </div>
        <div id="discover-section" class="panel" style="display:none;">
          <div class="hint" style="margin-bottom:10px;">Lists every Shared Drive your account can open, using the credentials from step 2.</div>
          <button class="btn sm" type="button" onclick="discoverDrives()">${I('refresh', 'sm')}Fetch drives</button>
          <div id="discover-results" style="margin-top:10px;"></div>
        </div>
        <p class="hint" style="margin:10px 0 0;">Use <code>root</code> for My Drive. For a Shared Drive or folder, paste the ID from its URL (for example <code>0AOM2i7Mi3uWIUk9PVA</code>).</p>
      </div>
    </section>

    <!-- 4. Security & login -->
    <section class="card" id="step-security">
      <div class="card-head"><span class="num">4</span><div><h2>Security &amp; login</h2><p>Encryption keys and optional sign-in.</p></div></div>
      <div class="sub-head">${I('key', 'sm')}Encryption keys<span class="tail"><span class="badge auto">Auto-generated</span></span></div>
      <p class="hint" style="margin:0 0 12px;">These keys sign download links and encrypt sessions. Keep them secret, and use the same keys again if you regenerate later.</p>
      <div class="grid">
        <div class="field"><label for="f-crypto-key">Encryption key (AES-256)</label><div class="key"><input type="text" class="input" id="f-crypto-key" readonly><button class="btn sm" type="button" onclick="regenKey('f-crypto-key', 32)" title="New key">${I('refresh', 'sm')}</button></div></div>
        <div class="field"><label for="f-hmac-key">Signing key (HMAC-SHA256)</label><div class="key"><input type="text" class="input" id="f-hmac-key" readonly><button class="btn sm" type="button" onclick="regenKey('f-hmac-key', 32)" title="New key">${I('refresh', 'sm')}</button></div></div>
      </div>

      <div class="sub">
        <label class="toggle" for="f-enable-login">
          <span><b>${I('lock', 'sm')} Require sign-in</b><small>Visitors must log in before they can see anything.</small></span>
          <input class="switch" type="checkbox" id="f-enable-login" onchange="toggleLogin(this.checked)">
        </label>
        <div id="login-section" style="display:none;margin-top:16px;">
          <div class="grid">
            <div class="field"><label for="f-login-days">Stay signed in for (days)</label><input type="number" class="input" id="f-login-days" value="7" min="1" max="365"></div>
            <div class="field"><label for="f-redirect-domain">Your worker URL</label><input type="text" class="input" id="f-redirect-domain" placeholder="https://your-worker.workers.dev"><span class="hint">Needed for Google sign-in.</span></div>
          </div>
          <div class="grid" id="opt-login" style="margin-top:14px;"></div>
          <div class="label" style="margin:18px 0 8px;">Users <span class="req">*</span></div>
          <div id="users-list"></div>
          <button class="btn sm" type="button" onclick="addUser()">${I('userPlus', 'sm')}Add user</button>
          <div class="sub">
            <label class="toggle" for="f-enable-social">
              <span><b>${I('google', 'sm')} "Sign in with Google" button</b><small>Lets listed users sign in with their Google account.</small></span>
              <input class="switch" type="checkbox" id="f-enable-social" onchange="toggleGoogleLogin(this.checked)">
            </label>
            <div id="google-login-fields" style="display:none;margin-top:14px;">
              <p class="hint" style="margin:0 0 10px;">Add <code>https://your-worker.workers.dev/google_callback</code> as an authorized redirect URI in your OAuth app.</p>
              <div class="grid">
                <div class="field"><label for="f-glogin-id">Client ID for login</label><input type="text" class="input" id="f-glogin-id" placeholder="xxxxxxxxxx.apps.googleusercontent.com"></div>
                <div class="field"><label for="f-glogin-secret">Client Secret for login</label><input type="text" class="input" id="f-glogin-secret" placeholder="GOCSPX-XXXXXXXX"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. More options -->
    <section class="card" id="step-options">
      <div class="card-head"><span class="num">5</span><div><h2>More options</h2><p>Everything else is optional. The defaults work well.</p></div>
        <div class="tail"><button class="btn sm" type="button" onclick="expandAllOptions()">${I('expand', 'sm')}Show all</button></div></div>
      ${FOLDS}
    </section>

    <!-- 6. Generate -->
    <section class="card gen-card" id="step-generate">
      <button class="btn primary big" type="button" id="gen-btn" onclick="handleGenerate()">${I('sparkles')}Generate worker code</button>
      <div id="gen-err" class="msg-err" style="display:none;justify-content:center;"></div>
      <div id="gen-loading" style="display:none;" class="loading"><span class="spin"></span><span id="loading-msg">Generating your worker code…</span></div>
    </section>

    <section class="card" id="output-card" style="display:none;">
      <div class="card-head"><span class="num ok">${I('check', 'sm')}</span><div><h2>Your worker is ready</h2><p>Copy it into Cloudflare and you're live.</p></div></div>
      <div class="deploy">
        <div><b>1. Create a Worker</b>dash.cloudflare.com → Workers &amp; Pages → Create → Worker</div>
        <div><b>2. Edit code</b>Replace everything with the code below</div>
        <div><b>3. Deploy</b>Click Deploy and open your workers.dev URL</div>
      </div>
      <div id="token-section" style="display:none;margin-bottom:16px;">
        <div class="label">${I('key', 'sm')} Save your refresh token; you'll need it to regenerate later</div>
        <div class="token-box" id="token-val"></div>
      </div>
      <div class="code-wrap">
        <div class="code-bar"><span class="dots"><i></i><i></i><i></i></span>worker.js<button class="btn sm" type="button" id="copy-btn">${I('copy', 'sm')}Copy</button></div>
        <pre class="code"><code id="code-out"></code></pre>
      </div>
      <div class="btn-row" style="margin-top:14px;">
        <button class="btn" type="button" onclick="downloadCode()">${I('download', 'sm')}Download worker.js</button>
        <a class="btn" href="https://dash.cloudflare.com/?to=/:account/workers-and-pages/create" target="_blank" rel="noopener">${I('external', 'sm')}Open Cloudflare</a>
        <button class="btn" type="button" onclick="resetOutput()" style="margin-left:auto;">${I('rotate', 'sm')}Generate another</button>
      </div>
    </section>
  </main>

  <footer>
    <div>&copy; <span id="yr"></span> Google Drive Index · <a href="https://github.com/Humanpredator/Google-Drive-Index" target="_blank" rel="noopener">GitHub</a> · Your credentials are never stored on any server.</div>
    <button class="btn sm danger" type="button" onclick="clearSaved()">${I('trash', 'sm')}Clear saved form data</button>
  </footer>
</div>

<script>
const ORIGIN = '${origin}';
const LS_KEY = 'gdi_gen_v4';
const OPTIONS = ${optionsJson};
const ICON = ${CLIENT_ICONS};

// ── Theme ─────────────────────────────────────────────────────────
function paintThemeBtn() {
  document.getElementById('theme-btn').innerHTML = document.documentElement.dataset.theme === 'dark' ? ICON.sun : ICON.moon;
}
function toggleTheme() {
  var t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  localStorage.setItem('gdi-gen-theme', t);
  paintThemeBtn();
}

// ── Step navigation highlight ─────────────────────────────────────
function watchSteps() {
  var links = Array.prototype.slice.call(document.querySelectorAll('#steps a'));
  if (!('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function(entries) {
    entries.forEach(function(e) {
      if (!e.isIntersecting) return;
      links.forEach(function(l) { l.classList.toggle('on', l.getAttribute('href') === '#' + e.target.id); });
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  links.forEach(function(l) { var t = document.querySelector(l.getAttribute('href')); if (t) io.observe(t); });
}

// ── Options built from the schema ─────────────────────────────────
function optHtml(o) {
  var id = 'o-' + o.k;
  if (o.type === 'bool') {
    return '<label class="toggle" for="' + id + '"><span><b>' + esc(o.label) + '</b>' + (o.help ? '<small>' + esc(o.help) + '</small>' : '') + '</span>'
      + '<input class="switch" type="checkbox" id="' + id + '"' + (o.d ? ' checked' : '') + '></label>';
  }
  var input;
  if (o.type === 'select') {
    input = '<select class="input" id="' + id + '">' + o.options.map(function(x) {
      return '<option value="' + esc(x[0]) + '"' + (x[0] === o.d ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
    }).join('') + '</select>';
  } else if (o.type === 'color') {
    input = '<input type="color" class="input" id="' + id + '" value="' + esc(o.d) + '">';
  } else if (o.type === 'number') {
    input = '<input type="number" class="input" id="' + id + '" value="' + o.d + '" min="' + o.min + '" max="' + o.max + '">';
  } else if (o.type === 'urls') {
    input = '<textarea class="input mono" id="' + id + '" rows="3" spellcheck="false" placeholder="' + esc(o.placeholder || '') + '"></textarea>';
  } else {
    input = '<input type="text" class="input" id="' + id + '" value="' + esc(o.d) + '" placeholder="' + esc(o.placeholder || '') + '">';
  }
  return '<div class="field' + (o.wide ? ' wide' : '') + '"><label for="' + id + '">' + esc(o.label) + '</label>' + input + (o.help ? '<span class="hint">' + esc(o.help) + '</span>' : '') + '</div>';
}
function renderOptions() {
  OPTIONS.forEach(function(o) {
    var box = document.getElementById('opt-' + o.s);
    if (box) box.insertAdjacentHTML('beforeend', optHtml(o));
  });
}
function getOptions() {
  var out = {};
  OPTIONS.forEach(function(o) {
    var el = document.getElementById('o-' + o.k);
    if (el) out[o.k] = o.type === 'bool' ? el.checked : el.value;
  });
  return out;
}
function setOptions(vals) {
  OPTIONS.forEach(function(o) {
    var el = document.getElementById('o-' + o.k);
    if (!el) return;
    var val = vals && Object.prototype.hasOwnProperty.call(vals, o.k) ? vals[o.k] : o.d;
    if (o.type === 'bool') el.checked = !!val; else el.value = val;
  });
}
function expandAllOptions() {
  document.querySelectorAll('[id^="sec-"]').forEach(function(e) { e.style.display = 'block'; });
  document.querySelectorAll('.opt-trig .caret').forEach(function(c) { c.className = 'caret'; });
  document.getElementById('step-options').scrollIntoView({ behavior: 'smooth' });
}
let authMethod = 'oauth';

// ── Auth method toggle ────────────────────────────────────────────
function setMethod(m) {
  authMethod = m;
  document.getElementById('card-oauth').className = 'choice' + (m === 'oauth' ? ' active' : '');
  document.getElementById('card-sa').className = 'choice' + (m === 'service_account' ? ' active' : '');
  document.getElementById('oauth-section').style.display = m === 'oauth' ? 'block' : 'none';
  document.getElementById('sa-section').style.display = m === 'service_account' ? 'block' : 'none';
  document.getElementById('creds-subtitle').textContent = m === 'oauth'
    ? 'Enter your OAuth credentials and authorize access to your drive.'
    : 'Paste your Service Account JSON key file contents below.';
}

// ── Key generation ────────────────────────────────────────────────
function genHex(bytes) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
}
function regenKey(id, bytes) {
  document.getElementById(id).value = genHex(bytes);
  saveData();
}

// ── Auto-discover Shared Drives ────────────────────────────────────
function toggleDiscoverSection() {
  const sec = document.getElementById('discover-section');
  sec.style.display = sec.style.display === 'none' ? 'block' : 'none';
}
async function getDiscoverAccessToken() {
  if (authMethod === 'service_account') {
    const saJson = v('f-sa-json');
    if (!saJson) throw new Error('Paste your Service Account JSON first (Step 2).');
    let sa;
    try { sa = JSON.parse(saJson); } catch(_) { throw new Error('Invalid Service Account JSON.'); }
    const iat = Math.floor(Date.now() / 1000);
    const toB64 = s => s.split('+').join('-').split('/').join('_').split('=').join('');
    const encH = toB64(btoa(JSON.stringify({ alg:'RS256', typ:'JWT' })));
    const encP = toB64(btoa(JSON.stringify({ iss:sa.client_email, scope:'https://www.googleapis.com/auth/drive', aud:'https://oauth2.googleapis.com/token', exp:iat+3600, iat })));
    const pemLines = sa.private_key.split('\\n').map(function(l){return l.trim();}).filter(function(l){return l && !l.startsWith('---');}).join('');
    const der = Uint8Array.from(atob(pemLines), function(c){return c.charCodeAt(0);}).buffer;
    const key = await crypto.subtle.importKey('pkcs8', der, { name:'RSASSA-PKCS1-v1_5', hash:'SHA-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(encH+'.'+encP));
    const jwt = encH+'.'+encP+'.'+toB64(btoa(String.fromCharCode.apply(null, new Uint8Array(sig))));
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body: new URLSearchParams({ grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion:jwt })
    });
    const d = await r.json();
    if (!d.access_token) throw new Error(d.error_description || d.error || 'SA token exchange failed');
    return d.access_token;
  }
  // OAuth: try refresh_token first, then auth_code
  const cid = v('f-client-id'), cs = v('f-client-secret');
  if (!cid || !cs) throw new Error('Enter your Client ID and Client Secret first (Step 2).');
  let rt = v('f-refresh-token');
  if (!rt) {
    // Try exchanging the auth code — also populates the refresh token field as a bonus
    const code = v('f-auth-code');
    if (!code) throw new Error('Enter your refresh token or paste the redirect URL from Google (Step 2).');
    let authCode = code;
    if (authCode.startsWith('http')) { try { authCode = new URL(authCode).searchParams.get('code') || authCode; } catch(_){} }
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body: new URLSearchParams({ code:authCode, client_id:cid, client_secret:cs, redirect_uri:'http://localhost', grant_type:'authorization_code' })
    });
    const d = await r.json();
    if (d.error) throw new Error(d.error_description || d.error);
    if (d.refresh_token) {
      document.getElementById('f-refresh-token').value = d.refresh_token;
      const rt_section = document.getElementById('already-have-token');
      if (rt_section) rt_section.style.display = 'block';
    }
    return d.access_token;
  }
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body: new URLSearchParams({ client_id:cid, client_secret:cs, refresh_token:rt, grant_type:'refresh_token' })
  });
  const d = await r.json();
  if (d.error) throw new Error(d.error_description || d.error);
  return d.access_token;
}
async function discoverDrives() {
  const resultsEl = document.getElementById('discover-results');
  resultsEl.innerHTML = '<span class="loading" style="justify-content:flex-start"><span class="spin"></span>Getting access token\u2026</span>';
  try {
    const token = await getDiscoverAccessToken();
    resultsEl.innerHTML = '<span class="loading" style="justify-content:flex-start"><span class="spin"></span>Fetching drives\u2026</span>';
    const r = await fetch('https://www.googleapis.com/drive/v3/drives?pageSize=100', {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!r.ok) throw new Error('API error ' + r.status);
    const data = await r.json();
    const drives = data.drives || [];
    if (!drives.length) { resultsEl.innerHTML = '<span class="hint">No Shared Drives found for this account.</span>'; return; }
    let html = '<div class="hint">Found ' + drives.length + ' Shared Drive(s). Tick the ones to add:</div><div class="discover-list" id="discover-checks">';
    drives.forEach(function(d) {
      html += '<label><input class="check discover-cb" type="checkbox" value="' + esc(d.id) + '" data-name="' + esc(d.name) + '">' + esc(d.name) + '<code>' + esc(d.id) + '</code></label>';
    });
    html += '</div><div class="btn-row"><button class="btn sm" type="button" onclick="addDiscoveredDrives()">' + ICON.plus + 'Add selected</button>'
      + '<button class="btn sm" type="button" onclick="selectAllDiscovered()">Select all</button></div>';
    resultsEl.innerHTML = html;
  } catch(e) {
    resultsEl.innerHTML = '<span class="msg-err">' + esc(e.message) + '</span>';
  }
}
function selectAllDiscovered() {
  document.querySelectorAll('.discover-cb').forEach(cb => cb.checked = true);
}
function addDiscoveredDrives() {
  const checked = [...document.querySelectorAll('.discover-cb:checked')];
  if (!checked.length) return;
  checked.forEach(cb => addDrive(cb.value, cb.dataset.name));
  document.getElementById('discover-section').style.display = 'none';
  document.getElementById('discover-results').innerHTML = '';
}

// ── Drive rows ────────────────────────────────────────────────────
let driveN = 0;
function addDrive(id = 'root', name = 'My Drive', protect = false, perCreds = {}) {
  const n = driveN++;
  const el = document.createElement('div');
  el.className = 'row-item drive-row';
  el.id = 'dr-' + n;
  el.innerHTML = '<button class="del-btn" type="button" onclick="document.getElementById(\\'dr-' + n + '\\').remove()" title="Remove drive">' + ICON.x + '</button>'
    + '<div class="drive-grid">'
    + '<div class="field"><label>Drive name</label><input class="input drive-name" value="' + esc(name) + '" placeholder="My Drive"></div>'
    + '<div class="field"><label>Drive ID</label><input class="input mono drive-id" value="' + esc(id) + '" placeholder="root or a Shared Drive / folder ID" spellcheck="false"></div>'
    + '<label class="inline-switch" title="Only allow this drive\\'s downloads when opened from this site"><input class="switch drive-protect" type="checkbox"' + (protect ? ' checked' : '') + '>Protect links</label>'
    + '</div>'
    + '<div style="margin-top:10px;"><button type="button" class="link-btn" onclick="toggleSec(\\'dr-creds-' + n + '\\', this)"><span class="caret closed">' + ICON.down + '</span>Separate credentials for this drive</button>'
    + '<div id="dr-creds-' + n + '" style="display:none;margin-top:10px;">'
    + '<p class="hint" style="margin:0 0 10px;">Leave empty to use the credentials from step 2. Fill in only if this drive belongs to another Google account or service account.</p>'
    + '<div class="grid g3">'
    + '<div class="field"><label>Client ID</label><input class="input drive-per-cid" value="' + esc(perCreds.client_id || '') + '" placeholder="optional"></div>'
    + '<div class="field"><label>Client Secret</label><input class="input drive-per-cs" value="' + esc(perCreds.client_secret || '') + '" placeholder="optional"></div>'
    + '<div class="field"><label>Refresh token</label><input class="input drive-per-rt" value="' + esc(perCreds.refresh_token || '') + '" placeholder="optional"></div>'
    + '<div class="field wide"><label>Service account JSON</label><textarea class="input mono drive-per-sa" rows="3" spellcheck="false" placeholder="Paste a service account JSON key, only if this drive uses its own">' + esc(perCreds.service_account_json || '') + '</textarea></div>'
    + '</div></div></div>';
  document.getElementById('drives-list').appendChild(el);
}
function getDrives() {
  return [...document.querySelectorAll('.drive-row')].map(r => {
    const obj = {
      id: r.querySelector('.drive-id').value.trim() || 'root',
      name: r.querySelector('.drive-name').value.trim() || 'Drive',
      protect_file_link: r.querySelector('.drive-protect').checked,
    };
    const cid = r.querySelector('.drive-per-cid')?.value.trim();
    const cs = r.querySelector('.drive-per-cs')?.value.trim();
    const rt = r.querySelector('.drive-per-rt')?.value.trim();
    const sa = r.querySelector('.drive-per-sa')?.value.trim();
    if (cid && cs && rt) { obj.client_id = cid; obj.client_secret = cs; obj.refresh_token = rt; }
    if (sa) obj.service_account_json = sa;
    return obj;
  });
}

// ── User rows ─────────────────────────────────────────────────────
let userN = 0;
function addUser(u = '', p = '') {
  const n = userN++;
  const el = document.createElement('div');
  el.className = 'row-item user-row';
  el.id = 'ur-' + n;
  el.innerHTML = '<button class="del-btn" type="button" onclick="document.getElementById(\\'ur-' + n + '\\').remove()" title="Remove user">' + ICON.x + '</button>'
    + '<div class="grid">'
    + '<div class="field"><label>Username</label><input class="input user-name" value="' + esc(u) + '" placeholder="admin" autocomplete="off"></div>'
    + '<div class="field"><label>Password</label><input class="input user-pass" value="' + esc(p) + '" placeholder="a strong password" type="text" autocomplete="off"></div>'
    + '</div>';
  document.getElementById('users-list').appendChild(el);
}
function getUsers() {
  return [...document.querySelectorAll('.user-row')].map(r => ({
    username: r.querySelector('.user-name').value.trim(),
    password: r.querySelector('.user-pass').value.trim(),
  })).filter(u => u.username);
}

// ── Collapsible sections ──────────────────────────────────────────
function toggleSec(id, trig) {
  const el = document.getElementById(id);
  const c = trig.querySelector('.caret');
  const open = el.style.display === 'none';
  el.style.display = open ? 'block' : 'none';
  if (c) c.className = 'caret' + (open ? '' : ' closed');
}
function toggleLogin(on) {
  document.getElementById('login-section').style.display = on ? 'block' : 'none';
  if (on && document.querySelectorAll('.user-row').length === 0) addUser('admin', '');
}
function toggleGoogleLogin(on) {
  document.getElementById('google-login-fields').style.display = on ? 'block' : 'none';
}

// ── Get Refresh Token ─────────────────────────────────────────────
async function fetchRefreshToken() {
  const errEl = document.getElementById('fetch-rt-err');
  const okEl = document.getElementById('fetch-rt-ok');
  const spinner = document.getElementById('fetch-rt-spinner');
  const btn = document.getElementById('fetch-rt-btn');
  errEl.style.display = 'none';
  okEl.style.display = 'none';

  const cid = v('f-client-id'), cs = v('f-client-secret');
  if (!cid) { errEl.textContent = 'Enter your Client ID first (Step 2).'; errEl.style.display = 'block'; return; }
  if (!cs) { errEl.textContent = 'Enter your Client Secret first (Step 2).'; errEl.style.display = 'block'; return; }
  const raw = v('f-auth-code');
  if (!raw) { errEl.textContent = 'Paste the redirect URL from Google (or the auth code) first.'; errEl.style.display = 'block'; return; }

  let authCode = raw;
  if (authCode.startsWith('http')) {
    try { authCode = new URL(authCode).searchParams.get('code') || authCode; } catch(_){}
  }

  btn.disabled = true;
  spinner.style.display = 'inline-flex';
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: authCode, client_id: cid, client_secret: cs, redirect_uri: 'http://localhost', grant_type: 'authorization_code' })
    });
    const d = await r.json();
    if (d.error) throw new Error(d.error_description || d.error);
    if (!d.refresh_token) throw new Error('No refresh_token returned. Use a fresh auth code — each code can only be used once.');
    document.getElementById('f-refresh-token').value = d.refresh_token;
    const rtSec = document.getElementById('already-have-token');
    if (rtSec) rtSec.style.display = 'block';
    okEl.style.display = 'block';
    saveData();
  } catch(e) {
    errEl.textContent = 'Error: ' + e.message;
    errEl.style.display = 'block';
  } finally {
    btn.disabled = false;
    spinner.style.display = 'none';
  }
}

// ── Google auth window ────────────────────────────────────────────
function openAuthWindow() {
  const cid = document.getElementById('f-client-id').value.trim();
  if (!cid) {
    const e = document.getElementById('auth-err');
    e.textContent = 'Enter your Client ID first.';
    e.style.display = 'block';
    return;
  }
  document.getElementById('auth-err').style.display = 'none';
  const url = 'https://accounts.google.com/o/oauth2/auth'
    + '?client_id=' + encodeURIComponent(cid)
    + '&redirect_uri=' + encodeURIComponent('http://localhost')
    + '&response_type=code&access_type=offline'
    + '&scope=' + encodeURIComponent('https://www.googleapis.com/auth/drive')
    + '&prompt=consent';
  window.open(url, '_blank');
}

// ── Generate ──────────────────────────────────────────────────────
async function handleGenerate() {
  const errEl = document.getElementById('gen-err');
  errEl.style.display = 'none';

  const drives = getDrives();
  if (!drives.length) { showErr('Add at least one drive.'); return; }

  let payload = {
    auth_method: authMethod,
    site_name: v('f-site-name') || 'Google Drive Index',
    roots: drives,
    crypto_key: v('f-crypto-key'),
    hmac_key: v('f-hmac-key'),
    enable_login: document.getElementById('f-enable-login').checked,
    users: getUsers(),
    login_days: v('f-login-days') || '7',
    redirect_domain: v('f-redirect-domain'),
    enable_social_login: document.getElementById('f-enable-social').checked,
    google_client_id_for_login: v('f-glogin-id'),
    google_client_secret_for_login: v('f-glogin-secret'),
    options: getOptions(),
  };

  if (authMethod === 'service_account') {
    const saJson = v('f-sa-json');
    if (!saJson) { showErr('Paste your Service Account JSON key file.'); return; }
    try { JSON.parse(saJson); } catch(e) { showErr('Invalid JSON. Make sure you pasted the full contents of the key file.'); return; }
    payload.service_account_json = saJson;
  } else {
    const cid = v('f-client-id'), cs = v('f-client-secret');
    if (!cid) { showErr('Client ID is required.'); return; }
    if (!cs) { showErr('Client Secret is required.'); return; }
    const directToken = v('f-refresh-token');
    const authRaw = v('f-auth-code');
    if (!directToken && !authRaw) { showErr('Paste the redirect URL from Google (or a refresh token).'); return; }
    let authCode = authRaw;
    if (authCode.startsWith('http')) {
      try { authCode = new URL(authCode).searchParams.get('code') || authCode; } catch(_){}
    }
    payload = { ...payload, client_id: cid, client_secret: cs, auth_code: directToken ? null : authCode, refresh_token: directToken || null };
  }

  document.getElementById('gen-btn').disabled = true;
  document.getElementById('gen-loading').style.display = 'block';
  document.getElementById('loading-msg').textContent = authMethod === 'service_account'
    ? 'Generating your worker code…'
    : 'Exchanging token & generating code…';

  try {
    // Static (GitHub Pages) build generates in the browser; the worker build posts to /generate
    const data = typeof window.gdiGenerate === 'function'
      ? await window.gdiGenerate(payload)
      : await (await fetch(ORIGIN + '/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })).json();
    if (data.error) throw new Error(data.error);

    document.getElementById('code-out').textContent = data.code;
    document.getElementById('output-card').style.display = 'block';
    document.getElementById('output-card').scrollIntoView({ behavior: 'smooth' });

    if (data.refresh_token && !payload.refresh_token) {
      document.getElementById('token-val').textContent = data.refresh_token;
      document.getElementById('token-section').style.display = 'block';
    }
    saveData();
  } catch(e) {
    showErr(e.message);
  } finally {
    document.getElementById('gen-btn').disabled = false;
    document.getElementById('gen-loading').style.display = 'none';
  }
}

function showErr(msg) {
  const e = document.getElementById('gen-err');
  e.textContent = msg;
  e.style.display = 'flex';
}
function v(id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; }
function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function resetOutput() {
  document.getElementById('output-card').style.display = 'none';
  document.getElementById('token-section').style.display = 'none';
  document.getElementById('f-auth-code').value = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function downloadCode() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([document.getElementById('code-out').textContent], { type: 'text/javascript' }));
  a.download = 'worker.js';
  a.click();
}

// ── Copy ──────────────────────────────────────────────────────────
document.getElementById('copy-btn').addEventListener('click', function() {
  navigator.clipboard.writeText(document.getElementById('code-out').textContent).then(() => {
    this.innerHTML = ICON.check + 'Copied';
    setTimeout(() => { this.innerHTML = ICON.copy + 'Copy'; }, 2000);
  });
});

// ── Persistence ───────────────────────────────────────────────────
const PERSIST = ['f-client-id','f-client-secret','f-site-name','f-redirect-domain','f-login-days','f-glogin-id'];

function saveData() {
  try {
    const d = { method: authMethod };
    PERSIST.forEach(id => { d[id] = v(id); });
    d.cryptoKey = v('f-crypto-key');
    d.hmacKey = v('f-hmac-key');
    d.options = getOptions();
    localStorage.setItem(LS_KEY, JSON.stringify(d));
  } catch(_) {}
}
function loadData() {
  try {
    const d = JSON.parse(localStorage.getItem(LS_KEY));
    if (!d) return;
    PERSIST.forEach(id => { const el = document.getElementById(id); if (el && d[id]) el.value = d[id]; });
    if (d.cryptoKey) document.getElementById('f-crypto-key').value = d.cryptoKey;
    if (d.hmacKey) document.getElementById('f-hmac-key').value = d.hmacKey;
    if (d.method) setMethod(d.method);
    if (d.options) setOptions(d.options);
  } catch(_) {}
}
function clearSaved() {
  localStorage.removeItem(LS_KEY);
  PERSIST.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  document.getElementById('f-site-name').value = 'Google Drive Index';
  document.getElementById('f-login-days').value = '7';
  setOptions(null);
  regenKey('f-crypto-key', 32);
  regenKey('f-hmac-key', 32);
  alert('Saved data cleared.');
}
PERSIST.forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener('input', saveData); });
renderOptions();
document.querySelectorAll('[id^="opt-"]').forEach(function(box) { box.addEventListener('change', saveData); box.addEventListener('input', saveData); });

// ── Init ──────────────────────────────────────────────────────────
document.getElementById('yr').textContent = new Date().getFullYear();
paintThemeBtn();
watchSteps();
loadData();
if (!v('f-crypto-key')) regenKey('f-crypto-key', 32);
if (!v('f-hmac-key')) regenKey('f-hmac-key', 32);
if (!document.querySelectorAll('.drive-row').length) addDrive('root', 'My Drive');
</script>
</body>
</html>`;

  return new Response(html, {
    headers: { 'Content-Type': 'text/html;charset=UTF-8' },
  });
}
