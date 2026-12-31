// Google Drive Index — web UI (v3)
// Plain JavaScript, no framework. Embedded into the worker by `npm run build`.
(() => {
  'use strict';

  const G = window.__GDI || {};
  const UI = G.ui || {};
  const PLAYER = G.player || {};
  const DRIVES = G.drives || [];

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const safeDecode = s => { try { return decodeURIComponent(s); } catch (_) { return s; } };
  const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;

  function formatSize(bytes) {
    const n = Number(bytes);
    if (!isFinite(n) || n < 0 || bytes === undefined || bytes === null || bytes === '') return '';
    const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    let i = 0, v = n;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return (i === 0 ? v : v.toFixed(v < 10 ? 2 : 1)) + ' ' + units[i];
  }
  const dateFmt = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const dateTimeFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const formatDate = (d, long) => { if (!d) return ''; const t = new Date(d); return isNaN(t) ? '' : (long ? dateTimeFmt : dateFmt).format(t); };

  const absLink = link => (UI.second_domain_for_dl && UI.downloaddomain ? UI.downloaddomain : location.origin) + link;
  const localLink = link => location.origin + link; // for thumbnails, always served by this site
  const previewLink = link => localLink(link) + '&preview=1'; // small text files the page reads itself, so they must be same-origin

  function loadScript(src) {
    loadScript.cache = loadScript.cache || {};
    return loadScript.cache[src] || (loadScript.cache[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true; s.onload = resolve; s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    }));
  }
  function loadCss(href) {
    if ($(`link[href="${href}"]`)) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href;
    document.head.appendChild(l);
  }

  async function copyText(text, msg = 'Link copied') {
    try { await navigator.clipboard.writeText(text); }
    catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    toast(msg);
  }

  // ---------------------------------------------------------------------------
  // Icons (24px stroke icons, Lucide-style)
  // ---------------------------------------------------------------------------
  const FILE = '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>';
  const ICONS = {
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    file: FILE,
    text: FILE + '<path d="M16 13H8M16 17H8M10 9H8"/>',
    sheet: FILE + '<path d="M8 13h8M8 17h8M12 11v8"/>',
    slides: FILE + '<rect x="8" y="12" width="8" height="6" rx="1"/>',
    pdf: FILE + '<path d="M9 15h1.5a1.5 1.5 0 0 0 0-3H9v6M15 12v6M15 12h2"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
    video: '<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2"/>',
    audio: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    drive: '<path d="M22 12H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><path d="M6 16h.01M10 16h.01"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    auto: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    select: '<rect width="18" height="18" x="3" y="3" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    sort: '<path d="m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    play: '<path d="M6 3l14 9-14 9V3z"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    restart: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
    star: '<path d="M11.5 2.3a.55.55 0 0 1 1 0l2.6 5.4 5.9.9a.55.55 0 0 1 .3 1l-4.3 4.2 1 5.9a.55.55 0 0 1-.8.6L12 17.5l-5.2 2.8a.55.55 0 0 1-.8-.6l1-5.9L2.700 9.600a.55.55 0 0 1 .3-1l5.900-.9z"/>',
    film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 12h18M3 16h4M17 8h4M17 16h4"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    next: '<path d="M5 4l10 8-10 8V4zM19 5v14"/>',
    prev: '<path d="M19 20 9 12l10-8v16zM5 19V5"/>',
    volume: '<path d="M11 5 6 9H2v6h4l5 4V5zM15.500 8.500a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    posters: '<rect width="7" height="18" x="3" y="3" rx="1.5"/><rect width="7" height="18" x="14" y="3" rx="1.5"/>',
    bug: '<path d="M8 2l1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3 3 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4"/>',
  };
  const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.file}</svg>`;

  // ---------------------------------------------------------------------------
  // File types
  // ---------------------------------------------------------------------------
  const FOLDER = 'application/vnd.google-apps.folder';
  const EXT = {
    video: ['mp4', 'webm', 'mkv', 'mov', 'm4v', 'avi', 'wmv', 'flv', 'mpg', 'mpeg', 'ts', '3gp', 'asf', 'rm', 'rmvb', 'm3u8'],
    audio: ['mp3', 'flac', 'wav', 'ogg', 'oga', 'opus', 'm4a', 'aac', 'wma', 'alac'],
    image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'svg', 'ico', 'tif', 'tiff', 'heic'],
    archive: ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso'],
    code: ['txt', 'md', 'markdown', 'json', 'js', 'mjs', 'ts', 'tsx', 'jsx', 'css', 'scss', 'html', 'htm', 'xml', 'yml', 'yaml', 'toml', 'ini', 'cfg', 'conf', 'log', 'csv', 'tsv', 'srt', 'vtt', 'ass', 'nfo', 'sh', 'bat', 'ps1', 'py', 'rb', 'php', 'go', 'rs', 'java', 'kt', 'c', 'h', 'cpp', 'hpp', 'cs', 'swift', 'sql', 'lua', 'r', 'dart', 'env', 'gitignore'],
    sheet: ['xls', 'xlsx', 'ods'],
    slides: ['ppt', 'pptx', 'odp'],
    text: ['doc', 'docx', 'odt', 'rtf', 'epub'],
  };
  const GDOC = {
    'application/vnd.google-apps.document': { name: 'Google Doc', icon: 'text', formats: ['pdf', 'docx', 'txt'] },
    'application/vnd.google-apps.spreadsheet': { name: 'Google Sheet', icon: 'sheet', formats: ['pdf', 'xlsx', 'csv'] },
    'application/vnd.google-apps.presentation': { name: 'Google Slides', icon: 'slides', formats: ['pdf', 'pptx'] },
    'application/vnd.google-apps.drawing': { name: 'Google Drawing', icon: 'image', formats: ['png', 'pdf'] },
  };
  function extOf(f) { return (f.fileExtension || (f.name.includes('.') ? f.name.split('.').pop() : '')).toLowerCase(); }
  function kindOf(f) {
    if (f.mimeType === FOLDER) return 'folder';
    if (GDOC[f.mimeType]) return 'gdoc';
    const ext = extOf(f);
    const mime = f.mimeType || '';
    if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
    for (const k of ['video', 'audio', 'image']) if (EXT[k].includes(ext) || mime.startsWith(k + '/')) return k;
    for (const k of ['archive', 'code', 'sheet', 'slides', 'text']) if (EXT[k].includes(ext)) return k;
    if (mime.startsWith('text/')) return 'code';
    return 'file';
  }
  function iconFor(f) {
    const k = kindOf(f);
    if (k === 'gdoc') return icon(GDOC[f.mimeType].icon, 't-gdoc');
    return icon(k === 'file' ? 'file' : k, 't-' + k);
  }

  // ---------------------------------------------------------------------------
  // API
  // ---------------------------------------------------------------------------
  async function post(url, body = {}, tries = 3) {
    let lastErr;
    for (let i = 0; i < tries; i++) {
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await r.json().catch(() => null);
        if (r.status === 401 && G.login) { location.href = '/login?error=' + encodeURIComponent(data?.error?.message || 'Please sign in'); return new Promise(() => {}); }
        if (!r.ok) throw new Error(data?.error?.message || data?.message || `Request failed (${r.status})`);
        if (!data) throw new Error('Empty response');
        return data;
      } catch (e) {
        lastErr = e;
        if (/not found|invalid/i.test(e.message)) break;
        if (i < tries - 1) await sleep(700 * (i + 1));
      }
    }
    throw lastErr;
  }

  // Folder passwords, kept for this tab. A password also covers everything inside its folder,
  // so use the one saved for the nearest parent.
  const pwKey = path => 'gdi-pw:' + path;
  function savedPassword(path) {
    for (let p = path.replace(/[^/]*$/, ''); p; p = p.replace(/[^/]*\/$/, '')) {
      const pw = sessionStorage.getItem(pwKey(p));
      if (pw !== null) return pw;
    }
    return '';
  }

  // Short-lived cache of folder pages so back/forward is instant.
  const listCache = new Map();

  // ---------------------------------------------------------------------------
  // Toasts
  // ---------------------------------------------------------------------------
  function toast(msg, type = 'ok', ms = 2600) {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.innerHTML = icon(type === 'error' ? 'alert' : 'check') + `<span>${esc(msg)}</span>`;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 250); }, ms);
    return t;
  }

  // ---------------------------------------------------------------------------
  // Theme & preferences
  // ---------------------------------------------------------------------------
  const pref = {
    get theme() { return localStorage.getItem('gdi-theme') || 'auto'; },
    set theme(v) { localStorage.setItem('gdi-theme', v); },
    get view() { return localStorage.getItem('gdi-view') || (UI.default_view === 'grid' ? 'grid' : 'list'); },
    set view(v) { localStorage.setItem('gdi-view', v); },
    get media() { return localStorage.getItem('gdi-media-view') || 'poster'; }, // folders of films and series have their own choice
    set media(v) { localStorage.setItem('gdi-media-view', v); },
    get sort() { try { return JSON.parse(localStorage.getItem('gdi-sort')) || { by: 'name', dir: 1 }; } catch (_) { return { by: 'name', dir: 1 }; } },
    set sort(v) { localStorage.setItem('gdi-sort', JSON.stringify(v)); },
  };
  function applyTheme() {
    let t = pref.theme;
    if (!['auto', 'light', 'dark'].includes(t)) t = 'auto';
    if (t === 'auto') {
      // "auto" follows the site default (uiConfig.theme); old Bootswatch names map to dark or light.
      const cfg = String(UI.theme || 'auto').toLowerCase();
      const darkNames = ['dark', 'darkly', 'cyborg', 'slate', 'solar', 'superhero', 'vapor', 'quartz'];
      if (cfg === 'auto') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      else t = darkNames.includes(cfg) ? 'dark' : 'light';
    }
    document.documentElement.dataset.theme = t;
    const btn = $('#theme-btn');
    if (btn) { btn.innerHTML = icon(pref.theme === 'auto' ? 'auto' : pref.theme === 'dark' ? 'moon' : 'sun'); btn.title = 'Theme: ' + pref.theme; }
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

  // ---------------------------------------------------------------------------
  // Routing (client-side; the worker serves the same shell for every page)
  // ---------------------------------------------------------------------------
  function parseRoute() {
    const p = location.pathname;
    const sp = new URLSearchParams(location.search);
    if (p === '/fallback') return { page: sp.has('a') ? 'file' : 'list', fallback: true, id: sp.get('id') || '', drive: 0, play: sp.has('play'), t: +sp.get('t') || 0 };
    let m = p.match(/^\/(\d+):search$/);
    if (m) return { page: 'search', drive: +m[1], q: sp.get('q') || '' };
    m = p.match(/^\/(\d+):(\/.*)$/);
    if (m) return { page: m[2].endsWith('/') ? 'list' : 'file', drive: +m[1], path: m[2], play: sp.has('play'), t: +sp.get('t') || 0 };
    return { page: 'home', drive: 0 };
  }

  let seq = 0; // increases on every navigation; async work checks it to avoid rendering stale pages
  let route = parseRoute();

  function navigate(url, replace = false) {
    if (url === location.pathname + location.search && !replace) return;
    // When a video's own page opens its player, closing the player can go back to that page.
    const film = !replace && route.page === 'file' && !route.play && /[?&]play=/.test(url);
    history[replace ? 'replaceState' : 'pushState']({ y: 0, film }, '', url);
    render();
    window.scrollTo(0, 0);
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target || a.hasAttribute('download') || a.dataset.native !== undefined) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (!/^\/(\d+:|fallback$|$)/.test(url.pathname)) return;
    e.preventDefault();
    navigate(url.pathname + url.search);
  });
  let landOn = '';
  window.addEventListener('popstate', () => {
    if (landOn) {
      history.replaceState(history.state, '', landOn);
      document.title = ''; // the tab would keep the title this entry had before
    }
    landOn = '';
    render();
  });

  // ---------------------------------------------------------------------------
  // Chrome: header + footer (rendered once)
  // ---------------------------------------------------------------------------
  function brandHtml() {
    if (UI.logo_image && UI.logo_link_name) {
      return `<img src="${esc(UI.logo_link_name)}" alt="${esc(G.siteName)}" style="${UI.logo_height ? `height:${esc(UI.logo_height)};` : 'height:28px;'}${UI.logo_width ? `width:${esc(UI.logo_width)};` : ''}">`;
    }
    return `<span class="brand-mark"></span><span class="brand-name">${esc(UI.logo_link_name || G.siteName)}</span>`;
  }

  function renderChrome() {
    document.body.classList.toggle('fixed-header', UI.fixed_header !== false);
    document.body.classList.toggle('fixed-footer', !!UI.fixed_footer);
    app.innerHTML = `
<header class="topbar">
  <div class="topbar-inner">
    <a class="brand" href="/">${brandHtml()}</a>
    ${DRIVES.length > 1 ? `<div class="menu" id="drive-menu">
      <button class="btn btn-ghost drive-btn" data-menu>${icon('drive')}<span class="drive-name"></span>${icon('down', 'sm')}</button>
      <div class="menu-pop">${DRIVES.map((d, i) => `<a class="menu-item" data-drive="${i}" href="/${i}:/">${icon('drive')}<span>${esc(d)}</span></a>`).join('')}</div>
    </div>` : ''}
    <form class="search" id="search-form" role="search">
      ${icon('search')}
      <input id="search-input" type="search" name="q" placeholder="Search files" autocomplete="off" aria-label="Search">
      <kbd>/</kbd>
    </form>
    <div class="top-actions">
      ${UI.contact_link ? `<a class="btn btn-ghost btn-icon" href="${esc(UI.contact_link)}" target="_blank" rel="noopener" title="Contact">${icon('mail')}</a>` : ''}
      <button class="btn btn-ghost btn-icon" id="theme-btn" type="button"></button>
      ${G.login && UI.show_logout_button !== false ? `<a class="btn btn-ghost btn-icon" href="/logout" data-native title="Sign out">${icon('logout')}</a>` : ''}
    </div>
  </div>
  <div class="progress" id="progress"></div>
</header>
<main id="content" class="container"></main>
${UI.show_quota ? '<div class="container"><div class="quota" id="quota" hidden><div class="quota-text"></div><div class="quota-bar"><span></span></div></div></div>' : ''}
<footer class="footer"${UI.hide_footer ? ' hidden' : ''}>
  <div class="container footer-inner">
    <span>© ${esc(UI.copyright_year || new Date().getFullYear())} ${UI.company_link ? `<a href="${esc(UI.company_link)}" target="_blank" rel="noopener">${esc(UI.company_name || G.siteName)}</a>` : esc(UI.company_name || G.siteName)}</span>
    ${UI.credit ? `<span class="muted">Powered by <a href="https://gitlab.com/GoogleDriveIndex/Google-Drive-Index" target="_blank" rel="noopener">Google Drive Index</a> v${esc(G.version)} (${esc(G.build)})</span>` : ''}
  </div>
</footer>
<div class="selbar" id="selbar" hidden>
  <span id="sel-count"></span>
  <button class="btn btn-sm btn-ghost" id="sel-all">Select all</button>
  ${UI.disable_player ? '' : `<button class="btn btn-sm" data-bulk="play" title="Play">${icon('play')}<span>Play</span></button>`}
  ${bulkMenu('up')}
  <button class="btn btn-sm" data-bulk="download" title="Download">${icon('download')}<span>Download</span></button>
  <button class="btn btn-sm" data-bulk="copy" title="Copy links">${icon('link')}<span>Copy links</span></button>
  <button class="btn btn-sm btn-ghost btn-icon" id="sel-clear" title="Clear selection" aria-label="Clear selection">${icon('x')}</button>
</div>`;

    $('#theme-btn').addEventListener('click', () => {
      pref.theme = { auto: 'light', light: 'dark', dark: 'auto' }[pref.theme] || 'auto';
      applyTheme();
      toast('Theme: ' + pref.theme);
    });
    applyTheme();

    $('#search-form').addEventListener('submit', e => {
      e.preventDefault();
      const q = $('#search-input').value.trim();
      if (q) navigate(`/${route.drive || 0}:search?q=${encodeURIComponent(q)}`);
    });

    document.addEventListener('click', e => {
      const trigger = e.target.closest('[data-menu]');
      $$('.menu.open').forEach(m => { if (!trigger || m !== trigger.parentElement) m.classList.remove('open'); });
      if (trigger) { e.preventDefault(); trigger.setAttribute('aria-expanded', trigger.parentElement.classList.toggle('open')); }
    });

    document.addEventListener('keydown', e => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
      if (e.key === '/' && !typing) { e.preventDefault(); $('#search-input').focus(); }
      if (e.key === 'Escape' && !e.defaultPrevented) { $$('.menu.open').forEach(m => m.classList.remove('open')); if (typing) document.activeElement.blur(); clearSelection(); }
    });

    $('#sel-all').addEventListener('click', () => pickAll?.());
    $('#selbar').addEventListener('click', e => { const b = e.target.closest('[data-bulk]'); if (b) bulk(b.dataset.bulk, [...selection.values()]); });
    $('#sel-clear').addEventListener('click', clearSelection);

    const scrolled = () => document.body.classList.toggle('scrolled', scrollY > 24);
    addEventListener('scroll', scrolled, { passive: true });
    if (UI.show_quota) loadQuota();
    if (UI.debug_mode) Debug.mount();
  }

  function updateChrome() {
    const dn = $('.drive-name');
    if (dn) dn.textContent = DRIVES[route.drive] || DRIVES[0] || '';
    $$('#drive-menu .menu-item').forEach(a => a.classList.toggle('active', +a.dataset.drive === route.drive && route.page !== 'home'));
    const si = $('#search-input');
    if (si) si.value = route.page === 'search' ? route.q : '';
    $('#drive-menu')?.toggleAttribute('hidden', route.page === 'home');
  }

  function setProgress(on) {
    const p = $('#progress');
    if (p) p.classList.toggle('on', on);
  }

  async function loadQuota() {
    try {
      const r = await fetch(`/${route.drive || 0}:quota`);
      const d = await r.json();
      const q = d.storageQuota;
      if (!q) return;
      const used = +q.usage || 0, total = +q.limit || 0;
      const pct = total ? Math.min(100, (used / total) * 100) : 0;
      const box = $('#quota');
      $('.quota-text', box).textContent = total ? `${formatSize(used)} of ${formatSize(total)} used (${pct.toFixed(1)}%)` : `${formatSize(used)} used`;
      $('.quota-bar span', box).style.width = pct + '%';
      box.classList.toggle('warn', pct > 90);
      box.hidden = false;
    } catch (_) { /* optional */ }
  }

  // ---------------------------------------------------------------------------
  // Selection: files and folders to play, download or copy together
  // ---------------------------------------------------------------------------
  const selection = new Map(); // link or address -> item, with its address as `href`
  let pickAll = null; // selects everything the current listing shows
  let paintPicks = null; // marks what is selected in the current listing
  const selecting = () => document.body.classList.contains('selecting');
  function updateSelbar() {
    const bar = $('#selbar');
    if (!bar) return;
    bar.hidden = selection.size === 0 && !selecting();
    $('#sel-count').textContent = selection.size + ' selected';
    $$('[data-bulk], [data-menu]', bar).forEach(b => { b.disabled = !selection.size; });
    paintPicks?.();
  }
  function clearSelection() {
    selection.clear();
    document.body.classList.remove('selecting');
    updateSelbar();
  }

  // ---------------------------------------------------------------------------
  // Shared page pieces
  // ---------------------------------------------------------------------------
  function crumbs(parts) {
    return `<nav class="crumbs" aria-label="Breadcrumb">${parts.map((p, i) => {
      const last = i === parts.length - 1;
      const label = `${p.icon ? icon(p.icon, 'sm') : ''}<span>${esc(p.label)}</span>`;
      return (i ? icon('right', 'sep') : '') + (last || !p.href ? `<span class="crumb current" title="${esc(p.label)}">${label}</span>` : `<a class="crumb" href="${esc(p.href)}" title="${esc(p.label)}">${label}</a>`);
    }).join('')}</nav>`;
  }

  function pathCrumbs(drive, path, isFile) {
    const parts = [{ label: DRIVES[drive] || 'Drive', href: `/${drive}:/`, icon: 'drive' }];
    const segs = path.split('/').filter(Boolean);
    let acc = `/${drive}:/`;
    segs.forEach((s, i) => {
      const last = i === segs.length - 1;
      acc += s + (last && isFile ? '' : '/');
      parts.push({ label: safeDecode(s), href: acc });
    });
    if (DRIVES.length > 1) parts.unshift({ label: 'Home', href: '/', icon: 'home' });
    return crumbs(parts);
  }

  const emptyState = (ic, title, msg = '', extra = '') => `<div class="empty">${icon(ic)}<h3>${esc(title)}</h3>${msg ? `<p>${esc(msg)}</p>` : ''}${extra}</div>`;
  const errorState = err => emptyState('alert', 'Something went wrong', String(err?.message || err), `<button class="btn" onclick="location.reload()">Try again</button>`);
  const skeletonRows = n => `<div class="skeleton">${'<div class="sk-row"><span></span><span></span><span></span></div>'.repeat(n)}</div>`;

  function setTitle(t) { document.title = t ? `${t} · ${G.siteName}` : G.siteName; }

  // ---------------------------------------------------------------------------
  // Films and series: what a file name says
  // ---------------------------------------------------------------------------
  // "Show.Name.S01E02.The.Return.1080p.WEB-DL.mkv" -> title, year, season, episode and quality tags.
  const TAGS = /\b(2160p|1440p|1080p|720p|480p|360p|4K|UHD|HDR10\+?|HDR|Dolby[ .]?Vision|DV|10bit|x26[45]|H\.?26[45]|HEVC|AVC|AV1|Blu-?Ray|BDRip|BRRip|REMUX|WEB[-. ]?DL|WEB[-. ]?Rip|HDTV|HDRip|DVDRip|DDP?\+?[. ]?[257]\.[01]|DTS(?:-HD)?|TrueHD|Atmos|AAC(?:[. ]?[257]\.[01])?|FLAC)(?![a-z0-9])/gi;
  const EPISODE = /(?:^|[^a-z0-9])(?:S(\d{1,2})[. _-]?E(\d{1,3})(?!\d)|(\d{1,2})x(\d{2,3})(?![\dp]))/i;
  const SEASON = /(?:^|[^a-z0-9])(?:season[ ._-]*|S)(\d{1,2})(?![a-z0-9])/i;
  const SEASON_FOLDER = /^(?:season|series|s)[ ._-]*(\d{1,2})\b/i;
  const IMDB = /[[({]?\s*(?:imdb(?:id)?[-=: ]*)?\b(tt\d{7,9})\b\s*[\])}]?/i;
  const FILM_DIR = /\b(movies?|films?|cinema)\b/i;
  const TV_DIR = /\b(tv|series|web ?series|shows?|anime|serials?)\b/i;
  const NOT_A_TITLE = /^(action|adventure|animation|anime|comedy|crime|documentar(y|ies)|drama|family|fantasy|horror|kids|musicals?|mystery|romance|sci-?fi|thriller|war|western|classics?|new|old|others?|misc|extras?|subs?|subtitles|samples?|trailers?|downloads?|uploads?|tamil|telugu|hindi|malayalam|kannada|english|korean|japanese|dubbed|hollywood|bollywood|kollywood|tollywood|\d+p|4k)$/i;
  const LANGUAGE_END = /(\S)\s+(tamil|telugu|hindi|malayalam|kannada|bengali|marathi|punjabi|korean|japanese|dual audio|multi audio|multi|dubbed)$/i;
  const plain = s => s.normalize('NFKD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

  // Episodes that aren't written as S01E02: "S2 - 05", "Ep 05" and, where `place` is a series, " - 688 [", "05. Title"
  // and "Show 05 1080p". Numbers of specials ("OVA - 01") are not episodes.
  const EXTRA = /(?:^|[^a-z])(?:ovas?|oads?|onas?|specials?|sp|movies?|films?|extras?|samples?|nc(?:op|ed))(?![a-z])/i;
  const NOT_MORE = '(?:v\\d)?(?![\\dp]|\\.\\d| ?(?:bit|[kmg]b))'; // 05 or 05v2, but not 1080p, 5.1 or 10bit
  const EPISODE_WORD = new RegExp('(?:^|[^a-z0-9])(?:(?:episode|ep)[ ._-]*(\\d{1,4})|E(\\d{2,3}))' + NOT_MORE, 'i');
  const SEASON_DASH = new RegExp('(?:^|[^a-z0-9])(?:season[ ._-]*|S)\\d{1,2}[ .]*[-–][ .]*(\\d{1,3})' + NOT_MORE, 'i');
  const DASH = new RegExp('(?:^|[\\s)!])[-–] ?(\\d{2,3}|1[0-7]\\d\\d)' + NOT_MORE + '(?=$|[\\s([-])', 'i');
  const FIRST = /^(\d{1,3})(?:v\d)?(?:\. |\s*[-–] |$)/;
  const LAST = /\s(\d{2,3})(?:v\d)?\s*$/;
  function looseEpisode(s, tagsAt, place) {
    const m = s.match(EPISODE_WORD) || s.match(SEASON_DASH) || (place?.series && (s.match(FIRST) || s.match(DASH) || (place.season && tagsAt < s.length && s.slice(0, tagsAt).replace(/[ ([]+(?:BD)?[ ([]*$/i, '').match(LAST)))) || null;
    if (!m) return null;
    const after = m.index + m[0].length;
    if (EXTRA.test(s.slice(0, m.index)) || /^\s*(?:ova|oad|special)\b/i.test(s.slice(after))) return null;
    return { index: m.index, after, n: +(m[1] || m[2]) };
  }

  const cleanSub = t => t.replace(/\[.*|[ (]*\b(?:BD|Dual[ .-]?Audio|Multi[ .-]?Subs?|Eng(?:lish)?[ .-]?Subs?)\b.*/i, '');
  function filmInfo(name, folder, place) {
    let s = folder ? name : name.replace(/\.[a-z0-9]{2,5}$/i, '');
    s = s.replace(/_/g, /\s/.test(s) ? ' ' : '.');
    const imdb = (s.match(IMDB) || [])[1] || '';
    if (imdb) s = s.replace(IMDB, ' ').trim();
    for (let i = 0; i < 2; i++) s = s.replace(/^\s*(?:\[[^\]]*\]|@\S+|www\.\S+)\s*[-–_]*\s*/i, '') || s;
    const tidy = t => (/\s/.test(t.trim()) ? t.replace(/_/g, ' ') : t.replace(/[._]+/g, ' ')).replace(/\s+/g, ' ').replace(/^[\s.–-]+|[\s.([{–-]+$/g, '');
    const found = [...s.matchAll(TAGS)];
    const tags = [...new Map(found.map(m => [m[0].toLowerCase(), m[0].replace(/^(DDP?\+?|AAC)[. ]/i, '$1 ')])).values()].slice(0, 5);
    let end = found.length ? found[0].index : s.length;
    const ep = folder ? null : s.match(EPISODE);
    const part = ep ? null : s.match(SEASON);
    const loose = folder || ep ? null : looseEpisode(s, end, place);
    // A year, but not the start of a date such as 2024-05-17.
    const years = [...s.slice(0, end).matchAll(/(?<![\dp])(?:19|20)\d{2}(?![\dp]|[-._ ]\d\d[-._ ]\d\d)/g)].filter(m => m.index > 0);
    const year = years.length ? years[years.length - 1] : null;
    let sub = '';
    if (ep) {
      const after = ep.index + ep[0].length;
      sub = end > after ? tidy(cleanSub(s.slice(after, end))) : '';
      end = Math.min(end, ep.index);
    }
    if (loose) {
      sub = end > loose.after ? tidy(cleanSub(s.slice(loose.after, end))) : '';
      end = Math.min(end, loose.index);
    }
    if (part && (part.index > 0 || loose)) end = Math.min(end, part.index);
    if (year) end = Math.min(end, year.index);
    const own = tidy(s.slice(0, end)).replace(LANGUAGE_END, '$1');
    // Any other number after the title ("Film (2015) - 04"): not another quality of the same film.
    const rest = ep || loose ? '' : (s.slice(year && year.index === end ? end + 4 : end).replace(TAGS, ' ').replace(/\[[0-9a-f]{8}\]|\d+ ?x ?\d+/gi, ' ').match(/(?<![a-z0-9.+])\d{1,3}(?![a-z0-9]|\.\d|[ -]?(?:bit|[kmg]b|fps|ch\b))/gi) || []).concat(s.slice(end).match(/\b(?:NC)?(?:OP|ED)\b/) || []).join();
    const disc = (s.slice(end).match(/\b(?:cd|disc|disk|part|pt)[ ._-]?(\d)\b/i) || [])[1] || '';
    return {
      title: own || tidy(s) || name, named: !!own, year: year ? year[0] : '', imdb, tags, sub, disc,
      season: ep ? +(ep[1] || ep[3]) : part ? +part[1] : loose ? place?.season || 1 : 0, ep: ep ? +(ep[2] || ep[4]) : loose ? loose.n : 0, type: ep || part || loose ? 'series' : 'movie', rest,
    };
  }

  // The same, using the folders it is in ("Breaking Bad/Season 1/03 And the Bag.mkv"). `film` says whether
  // this looks like a film or an episode at all; home videos and other files are left alone.
  const filmMemo = new Map();
  function filmOf(f, segs = []) {
    const memo = segs.join('/') + '/' + f.name;
    if (filmMemo.has(memo)) return filmMemo.get(memo);
    const folder = f.mimeType === FOLDER;
    const season = +(segs.map(n => (n.replace(/_/g, ' ').match(SEASON) || [])[1]).filter(Boolean).pop() || 0);
    const series = !segs.slice(-2).some(n => EXTRA.test(n)) && (!!season || segs.some(n => TV_DIR.test(n) && !FILM_DIR.test(n)));
    const i = filmInfo(f.name, folder, { series, season });
    i.dirSeason = season;
    const near = segs.slice(-2).join(' / ');
    const seasonDir = ((segs[segs.length - 1] || '').match(SEASON_FOLDER) || [])[1];
    const upName = segs.slice().reverse().find(n => !SEASON_FOLDER.test(n)) || '';
    const up = upName ? filmInfo(upName, true) : null;
    if (!folder && !i.ep && seasonDir) {
      const n = f.name.match(/^\D{0,12}?(\d{1,3})(?=\D)\s*[-._ ]*(.*?)(\.[a-z0-9]{2,5})$/i);
      if (n) Object.assign(i, { ep: +n[1], season: +seasonDir, type: 'series', named: false, sub: filmInfo(n[2] + n[3]).title.replace(/^\d+$/, '') });
    }
    if (up && up.named && !folder) {
      const alike = plain(up.title).includes(plain(i.title)) || plain(i.title).includes(plain(up.title));
      if (i.ep && !i.named) Object.assign(i, { title: up.title, named: true, year: up.year, imdb: i.imdb || up.imdb });
      else if (alike && (up.year || up.imdb)) Object.assign(i, { title: i.ep ? i.title : up.title, year: i.year || up.year, imdb: i.imdb || up.imdb });
    }
    if (folder && i.type === 'movie' && !FILM_DIR.test(near) && TV_DIR.test(near)) i.type = 'series';
    if (folder && SEASON_FOLDER.test(f.name)) Object.assign(i, { film: false, seasonFolder: true });
    else if (folder) i.film = !!(i.imdb || i.year || i.season || (TV_DIR.test(near) && !NOT_A_TITLE.test(i.title)));
    else i.film = !!(i.imdb || i.ep || i.year || i.tags.length || FILM_DIR.test(near) || (f.videoMediaMetadata?.durationMillis || 0) > 36e5);
    i.label = i.ep ? `S${i.season} E${i.ep}` : '';
    // Files that are the same film or episode in another quality share this.
    // An episode whose number isn't known is never "the same", or a whole season would look like one film.
    i.same = i.film && !folder && (i.ep || (i.type === 'movie' && (i.year || i.tags.length))) ? [i.type, plain(i.title), i.year, i.season, i.ep, i.disc, i.rest].join('|') : '';
    filmMemo.set(memo, i);
    return i;
  }
  const pathSegs = path => path.replace(/^\/\d+:/, '').split('/').slice(1, -1).map(safeDecode); // folders a path goes through

  // 1080p, 720p… from the name, or from the picture size Google Drive reports. Width decides, as films are often cropped.
  // Failing both, from the folder ("Show S01 1080p/01. Pilot.mkv").
  const QUALITY = /(?<![a-z0-9])(2160|1440|1080|720|480|360)p(?![a-z0-9])/i;
  const folderQuality = new WeakMap();
  function qualityOf(f) {
    const tag = (f.name.match(QUALITY) || [])[1] || (/\b(4K|UHD)\b/i.test(f.name) ? 2160 : 0);
    const { width: w = 0, height: h = 0 } = f.videoMediaMetadata || {};
    const height = +tag || (!w ? folderQuality.get(f) || 0 : (([[3200, 2160], [2200, 1440], [1700, 1080], [1100, 720], [800, 480]].find(([min]) => Math.max(w, h) >= min) || [0, Math.min(w, h)])[1]));
    return { height, label: height >= 2160 ? '4K' : height ? height + 'p' : '' };
  }
  const minutesOf = f => Math.round((f.videoMediaMetadata?.durationMillis || 0) / 60000);
  const runtime = min => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}` : min ? min + ' min' : '');

  // [{ info, files }]: one entry per film or episode, its files from best to lowest quality.
  const anyQuality = dir => plain(dir.replace(/_/g, ' ').replace(/\b(?:\d{3,4}p|4K|dual[ -]?audio|(?:eng(?:lish)?|multi)[ -]?sub(?:s|bed)?)\b/gi, ' '));
  function groupFilms(files, segsOf) {
    const groups = new Map();
    files.forEach((f, n) => {
      const segs = segsOf(f);
      const info = filmOf(f, segs);
      const inDir = segs.map(n => (n.match(QUALITY) || [])[1]).filter(Boolean).pop();
      if (inDir) folderQuality.set(f, +inDir);
      const key = info.same || 'n' + n;
      if (groups.has(key)) groups.get(key).files.push(f); else groups.set(key, { info, files: [f] });
    });
    // "Show S3 1080p/" and "Show S3 720p/" may name the show differently, but hold the same episodes.
    const twins = new Map();
    for (const [key, g] of groups) {
      if (!g.info.ep) continue;
      const dirs = new Set(g.files.map(f => segsOf(f).join('/')));
      const id = [anyQuality([...dirs][0]), g.info.dirSeason || g.info.season, g.info.ep].join('|');
      const twin = twins.get(id);
      if (!twin) twins.set(id, { g, dirs });
      else if (![...dirs].some(d => twin.dirs.has(d))) { twin.g.files.push(...g.files); dirs.forEach(d => twin.dirs.add(d)); groups.delete(key); }
    }
    for (const g of groups.values()) g.files.sort((a, b) => qualityOf(b).height - qualityOf(a).height || (+b.size || 0) - (+a.size || 0));
    return [...groups.values()];
  }
  // "1080p", with whatever else tells two versions apart.
  function versionLabels(files) {
    const base = files.map(f => {
      const edition = (f.name.match(/\b(extended|director'?s[ .]cut|unrated|theatrical|remastered|imax|3d|remux|hdr)\b/i) || [])[0];
      return [qualityOf(f).label || extOf(f).toUpperCase(), edition && edition.replace('.', ' ')].filter(Boolean).join(' ');
    });
    return base.map((b, i) => (base.indexOf(b) !== base.lastIndexOf(b) ? `${b} · ${formatSize(files[i].size)}` : b));
  }

  // ---------------------------------------------------------------------------
  // Films and series: details from the Worker (poster, rating, plot, cast, episodes)
  // ---------------------------------------------------------------------------
  const details = new Map(); // question -> { promise, value }
  const MATCH_KEY = 'gdi-match'; // titles the visitor corrected
  const matchKey = i => [i.type, plain(i.title), i.year].join('|');
  function question(i, season) {
    if (UI.movie_info === false || !i.film) return '';
    const chosen = store.read(MATCH_KEY)[matchKey(i)];
    if (chosen === 'none') return '';
    const q = new URLSearchParams(chosen ? { id: chosen.id, type: chosen.type } : i.imdb ? { id: i.imdb, type: i.type } : { type: i.type, title: i.title, year: i.year });
    if (i.type === 'series' && season) q.set('season', season);
    return q.toString();
  }
  let asking = 0;
  const waiting = [];
  function lookup(i, season = 0) {
    const q = question(i, season);
    if (!q) return Promise.resolve(null);
    if (details.has(q)) return details.get(q).promise;
    const entry = {};
    details.set(q, entry);
    entry.promise = (async () => {
      if (asking >= 6) await new Promise(r => waiting.push(r));
      asking++;
      try {
        const r = await fetch(`/${route.drive || 0}:movie?${q}`);
        if (!r.ok) throw new Error(r.status);
        const d = await r.json();
        return (entry.value = d.id ? d : null);
      } catch (_) {
        details.delete(q); // ask again next time
        return null;
      } finally { asking--; waiting.shift()?.(); }
    })();
    return entry.promise;
  }
  const known = (i, season = 0) => details.get(question(i, season))?.value; // undefined while unknown

  const small = u => (u || '').replace('/background/medium/', '/background/small/');
  const medium = u => (u || '').replace('/poster/small/', '/poster/medium/');
  const rating = d => (d?.rating ? `<span class="rating">${icon('star')}${d.rating.toFixed(1)}</span>` : '');
  const picture = (src, extra = '') => (src ? `<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(src)}" alt=""${extra} onerror="this.remove()">` : '');

  // ---- Tiles: a poster, or a wide still. Details are filled in once the tile comes near the screen. ----
  let tiles = [];
  function filmTile(o) {
    const n = o.info?.film ? tiles.push(o) - 1 : -1;
    const at = o.key ? posOf(o.key) : null;
    const done = at && at.d ? Math.min(100, (at.t / at.d) * 100) : 0;
    const seen = !done && o.key && store.read(SEEN)[o.key];
    return `<a class="tile ${o.wide ? 'wide' : 'poster'}" href="${esc(o.href)}" title="${esc(o.tip || o.title)}"${n >= 0 ? ` data-film="${n}"` : ''}${o.key ? ` data-key="${esc(o.key)}"` : ''}>
  <span class="tile-media">${icon(o.icon || 'film')}${picture(o.img)}${o.tag ? `<b class="tile-tag">${esc(o.tag)}</b>` : ''}${seen ? `<span class="tile-seen" title="Watched">${icon('check')}</span>` : ''}${o.icon === 'folder' ? '' : `<span class="tile-play">${icon('play')}</span>`}${done ? `<span class="bar"><i style="width:${done.toFixed(1)}%"></i></span>` : ''}</span>
  <span class="tile-body"><span class="tile-name">${esc(o.title)}</span><span class="tile-meta">${esc(o.meta || '')}</span></span>${o.remove ? `<button class="tile-x" type="button" data-remove="${esc(o.remove)}" title="Remove from this row" aria-label="Remove from this row">${icon('x')}</button>` : ''}</a>`;
  }
  function paintTile(el, o, d) {
    if (!d) return;
    const still = o.wide && (d.episodes || []).find(e => e.n === o.info.ep)?.image;
    const src = o.wide ? still || small(d.backdrop) : d.poster;
    if (src) {
      const img = new Image();
      img.alt = ''; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
      img.onload = () => { const box = $('.tile-media', el); $('img', box)?.remove(); $('.i', box).after(img); };
      img.src = src;
    }
    if (!o.keepTitle) $('.tile-name', el).textContent = d.title;
    if (!o.meta) $('.tile-meta', el).innerHTML = [esc(d.year), rating(d)].filter(Boolean).join('');
  }
  const near = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    near.unobserve(e.target);
    const o = tiles[e.target.dataset.film];
    if (o) lookup(o.info, o.season).then(d => { if (e.target.isConnected) paintTile(e.target, o, d); });
  }), { rootMargin: '400px' });
  // Arrows only for rows wider than the page.
  const rowWidth = new ResizeObserver(list => list.forEach(e => e.target.closest('.row-section')?.classList.toggle('fits', e.target.scrollWidth <= e.target.clientWidth + 1)));
  function fillTiles(root) {
    $$('.film-row', root).forEach(r => rowWidth.observe(r));
    $$('[data-film]', root).forEach(el => {
      const o = tiles[el.dataset.film];
      const d = known(o.info, o.season);
      if (d !== undefined) paintTile(el, o, d); else near.observe(el);
    });
  }
  const row = (title, cards, id = '') => (cards.length ? `<section class="row-section"${id ? ` id="${id}"` : ''}><div class="row-head"><h2>${esc(title)}</h2><span class="row-nav"><button class="btn btn-ghost btn-icon btn-sm" data-scroll="-1" aria-label="Scroll left">${icon('left')}</button><button class="btn btn-ghost btn-icon btn-sm" data-scroll="1" aria-label="Scroll right">${icon('right')}</button></span></div><div class="film-row">${cards.join('')}</div></section>` : '');
  document.addEventListener('click', e => {
    const x = e.target.closest('[data-remove]');
    if (x) {
      e.preventDefault();
      const [box, key] = x.dataset.remove.split('\n');
      store.set(box, key);
      const section = x.closest('.row-section');
      x.closest('.tile').remove();
      if (!$('.tile', section)) section.remove();
      return;
    }
    const s = e.target.closest('[data-scroll]');
    if (s) { const r = $('.film-row', s.closest('.row-section')); r.scrollBy({ left: s.dataset.scroll * r.clientWidth * 0.85, behavior: 'smooth' }); }
  }, true);

  // The large header of a film, a series or a season.
  function hero(h) {
    return `<section class="hero-film${h.backdrop ? ' has-art' : ''}">
  ${h.backdrop ? `<div class="hero-art">${picture(h.backdrop)}</div>` : ''}
  ${h.crumbs || ''}
  <div class="hero-main${h.wide ? ' wide' : ''}">
    ${h.art}
    <div class="hero-text">
      <h1>${esc(h.title)}</h1>
      ${h.sub ? `<p class="hero-sub">${esc(h.sub)}</p>` : ''}
      <p class="hero-facts">${h.facts.filter(Boolean).join('')}</p>
      ${h.genres?.length ? `<p class="hero-genres">${h.genres.map(esc).join(' · ')}</p>` : ''}
      ${h.plot ? `<p class="hero-plot">${esc(h.plot)}</p>` : ''}
      ${h.actions || ''}
    </div>
  </div>
</section>`;
  }
  const imdbLink = d => (d ? `<a class="imdb" href="https://www.imdb.com/title/${esc(d.id)}/" target="_blank" rel="noopener noreferrer" title="Open on IMDb">${d.rating ? icon('star') + d.rating.toFixed(1) : ''}<b>IMDb</b></a>` : '');
  const fact = t => (t ? `<span>${esc(t)}</span>` : '');

  function modal(html, cls = '') {
    const m = document.createElement('dialog');
    m.className = 'modal ' + cls;
    m.innerHTML = `<button class="btn btn-ghost btn-icon modal-x" type="button" aria-label="Close">${icon('x')}</button>${html}`;
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('.modal-x')) m.close(); });
    m.addEventListener('close', () => m.remove());
    document.body.appendChild(m);
    m.showModal();
    return m;
  }

  // ---------------------------------------------------------------------------
  // What this visitor watched, kept in their browser
  // ---------------------------------------------------------------------------
  const store = {
    read(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_) { return {}; } },
    set(k, id, value, max = 300) {
      const all = store.read(k);
      delete all[id];
      if (value) all[id] = value;
      Object.keys(all).slice(0, -max).forEach(x => delete all[x]); // the oldest are first
      try { localStorage.setItem(k, JSON.stringify(all)); } catch (_) { /* storage full or blocked */ }
    },
  };
  const POS_KEY = 'gdi-pos'; // key -> { t: seconds, d: length, w: when, n, s, i: name, second line and picture for "Continue watching" }
  const SEEN = 'gdi-seen';
  const LIST = 'gdi-list';
  function posOf(key) {
    const v = store.read(POS_KEY)[key];
    return typeof v === 'number' ? { t: v, d: 0, w: 0 } : v || null; // older versions kept only the seconds
  }
  function savePos(key, t, d, about) { // the first seconds don't count, and leave an episode that is up next where it is
    if (d && t > d - Math.max(10, d * 0.04)) { // the credits count as finished
      store.set(POS_KEY, key);
      store.set(SEEN, key, Date.now(), 1000);
    } else if (t > 5 || posOf(key)?.t !== 0) store.set(POS_KEY, key, t > 5 && d ? { ...posOf(key), ...about, t: Math.floor(t), d: Math.floor(d), w: Date.now() } : null, 100);
  }
  const viewUrl = key => key + (key.includes('?') ? '&' : '?') + 'a=view';
  const keyOf = href => href.replace(/[?&]a=view.*$/, '');
  function keyInfo(key) { const p = key.split('?')[0]; return filmOf({ name: safeDecode(p.split('/').pop()) }, pathSegs(p)); }

  // "Continue watching" and "My list" for one drive, or for all when drive is null.
  function ownRows(drive) {
    if (UI.home_rows === false) return '';
    const mine = box => Object.entries(store.read(box)).filter(([k, v]) => typeof v === 'object' && (drive === null || k.startsWith(`/${drive}:`))).sort((a, b) => b[1].w - a[1].w).slice(0, 20);
    const card = (box, wide) => ([key, v]) => {
      const info = key.startsWith('/fallback') ? null : keyInfo(key);
      const left = v.d ? Math.max(1, Math.round((v.d - v.t) / 60)) : 0;
      return filmTile({ href: viewUrl(key) + (wide ? '&play=1' : ''), key, info, season: wide ? info?.season : 0, wide, img: v.i, title: v.n || info?.title || 'Video', meta: wide ? [v.s || info?.label, left ? runtime(left) + ' left' : 'Up next'].filter(Boolean).join(' · ') : v.s, remove: box + '\n' + key });
    };
    return row('Continue watching', UI.disable_player ? [] : mine(POS_KEY).map(card(POS_KEY, true))) + row('My list', mine(LIST).map(card(LIST, false)));
  }

  // ---------------------------------------------------------------------------
  // Pages
  // ---------------------------------------------------------------------------
  const content = () => $('#content');

  function pageHome() {
    if (DRIVES.length === 1) return navigate('/0:/', true);
    setTitle('');
    content().innerHTML = `
<section class="hero">
  <h1>${esc(G.siteName)}</h1>
  <p class="muted">${plural(DRIVES.length, 'drive')} available</p>
</section>
<div class="drive-grid">${DRIVES.map((d, i) => `
  <a class="drive-card" href="/${i}:/">
    <span class="drive-card-icon">${icon('drive')}</span>
    <span class="drive-card-name">${esc(d)}</span>
    ${icon('right', 'chev')}
  </a>`).join('')}
</div>${ownRows(null)}`;
    fillTiles(content());
  }

  // ---- Listing (folders, search results, fallback folders) ----
  function listingShell(head) {
    const sort = pref.sort;
    return `
${head}
<div id="hero"></div>
<div id="rows"></div>
<div id="head-md" class="markdown card" hidden></div>
<div class="folder-acts" id="folder-acts" hidden></div>
<div class="toolbar">
  <div class="filter">${icon('search', 'sm')}<input id="filter" type="search" placeholder="Filter this folder" autocomplete="off"></div>
  <div class="toolbar-right">
    <span class="muted count" id="count"></span>
    <label class="select" title="Sort">${icon('sort', 'sm')}
      <select id="sort">
        ${[['name', 1, 'Name A–Z'], ['name', -1, 'Name Z–A'], ['date', -1, 'Newest'], ['date', 1, 'Oldest'], ['size', -1, 'Largest'], ['size', 1, 'Smallest']]
          .map(([by, dir, label]) => `<option value="${by}:${dir}"${sort.by === by && sort.dir === dir ? ' selected' : ''}>${label}</option>`).join('')}
      </select>
    </label>
    <div class="segmented" role="group" aria-label="View">
      <button class="btn btn-ghost btn-icon" data-view="poster" title="Posters" hidden>${icon('posters')}</button>
      <button class="btn btn-ghost btn-icon" data-view="grid" title="Grid view">${icon('grid')}</button>
      <button class="btn btn-ghost btn-icon" data-view="list" title="List view">${icon('list')}</button>
    </div>
  </div>
</div>
<div class="listing ${pref.view}" id="listing">
  <div class="list-head">
    ${UI.allow_selecting_files ? '<input type="checkbox" id="select-all" class="check" aria-label="Select all">' : '<span></span>'}
    ${[['name', 'Name', true, ''], ['size', 'Size', UI.display_size, 'col-size'], ['date', 'Modified', UI.display_time, 'col-date']].map(([by, label, on, cls]) => (on ? `<button type="button" class="${cls}" data-sort="${by}">${label}${icon('down', 'sm')}</button>` : `<span class="${cls}"></span>`)).join('')}<span></span>
  </div>
  <div id="items">${skeletonRows(8)}</div>
  <div id="sentinel"></div>
</div>
<div id="readme-md" class="markdown card" hidden></div>`;
  }

  /**
   * Generic paged listing.
   * opts.fetchPage(token, index) -> worker response
   * opts.hrefFor(item) -> url for a row (null for click handler)
   * opts.onOpen(item, e) -> optional click handler (search results)
   * opts.segs(item) -> names of the folders the item is in
   */
  function runListing(opts) {
    const mySeq = seq;
    const state = opts.cached || { items: [], next: null, index: 0, done: false };
    let loading = false;
    let filter = '';
    let about = null; // what kind of film folder this is, see describe()
    let mode = pref.view;
    const segsOf = opts.segs || (() => []);

    const itemsEl = $('#items');
    const listingEl = $('#listing');
    const pickKey = f => f.link || opts.hrefFor(f);
    const canPick = f => UI.allow_selecting_files && !!(f.mimeType === FOLDER ? opts.hrefFor(f) : f.link);
    const withHref = f => ({ ...f, href: opts.hrefFor(f) });
    const pick = (f, on) => { if (on) selection.set(pickKey(f), withHref(f)); else selection.delete(pickKey(f)); };
    const boxes = () => $$('.item, a.tile, a.ep', itemsEl).filter(el => !el.parentElement.closest('.item'));
    const itemOf = el => (el.classList.contains('item') ? view[+el.dataset.idx] : view.find(f => opts.hrefFor(f) === el.getAttribute('href')));
    pickAll = async () => { await all(); boxes().forEach(el => { const f = itemOf(el); if (f && canPick(f)) pick(f, true); }); updateSelbar(); };
    paintPicks = () => {
      const on = selecting();
      let some = false, every = true;
      boxes().forEach(el => {
        const f = itemOf(el);
        if (!f || !canPick(f)) return;
        const picked = selection.has(pickKey(f));
        if (picked) some = true; else every = false;
        el.classList.toggle('selected', picked);
        const box = $('.row-check', el);
        if (box) box.checked = picked;
        else if (on) { el.setAttribute('role', 'checkbox'); el.setAttribute('aria-checked', picked); } else { el.removeAttribute('role'); el.removeAttribute('aria-checked'); }
      });
      const head = $('#select-all');
      if (head) { head.checked = some && every; head.indeterminate = some && !every; }
      const b = $('#folder-acts [data-select]');
      if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    };
    onLeave(() => { pickAll = paintPicks = null; });

    // Play, open in a player or download everything here. A drive's top level with only folders in it is
    // left out: that would be the whole drive, and folders can still be selected.
    function drawActs() {
      const box = $('#folder-acts');
      const files = view.filter(f => f.mimeType !== FOLDER);
      const whole = !opts.mixed && view.length > 0 && (files.length > 0 || route.fallback || route.path !== '/');
      const media = whole && (files.some(playable) || files.length < view.length);
      const html = `${media && !UI.disable_player ? `<button class="btn" type="button" data-bulk="play">${icon('play')}Play all</button>` : ''}${media ? bulkMenu() : ''}${whole && UI.display_download ? `<button class="btn" type="button" data-bulk="download">${icon('download')}Download all</button>` : ''}${UI.allow_selecting_files && view.some(canPick) ? `<button class="btn toggle" type="button" data-select aria-pressed="false">${icon('select')}Select</button>` : ''}`;
      box.hidden = !html;
      if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; } // keeps an open menu open
    }
    $('#folder-acts').addEventListener('click', async e => {
      if (e.target.closest('[data-select]')) {
        if (selecting()) return clearSelection();
        document.body.classList.add('selecting');
        return updateSelbar();
      }
      const b = e.target.closest('[data-bulk]');
      if (!b) return;
      await all();
      if (mySeq === seq) bulk(b.dataset.bulk, view.map(withHref));
    });
    async function all() {
      while (!state.done && mySeq === seq) { if (loading) await sleep(100); else await loadMore(); }
    }

    function sorted() {
      const { by, dir } = pref.sort;
      const arr = state.items.filter(f => !filter || f.name.toLowerCase().includes(filter));
      const folders = arr.filter(f => f.mimeType === FOLDER);
      const files = arr.filter(f => f.mimeType !== FOLDER);
      const cmp = (a, b) => {
        if (by === 'size') return dir * ((+a.size || 0) - (+b.size || 0));
        if (by === 'date') return dir * (new Date(a.modifiedTime || 0) - new Date(b.modifiedTime || 0));
        return dir * a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      };
      folders.sort(by === 'size' ? (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) : cmp);
      files.sort(cmp);
      return folders.concat(files);
    }

    // Is this a folder of films, a series with season folders, or one season?
    function describe() {
      const main = state.items.filter(f => f.mimeType === FOLDER || !/\.(srt|vtt|ass|ssa|sub|idx|nfo|txt|md|jpe?g|png|webp)$/i.test(f.name));
      if (!main.length) return null;
      const infos = main.map(f => filmOf(f, segsOf(f)));
      const segs = segsOf(main[0]);
      if (infos.filter(i => i.seasonFolder).length >= main.length * 0.6) return segs.length ? { kind: 'show', info: { ...filmOf({ name: segs[segs.length - 1], mimeType: FOLDER }, segs.slice(0, -1)), film: true, type: 'series' }, season: 0 } : null;
      if (infos.filter(i => i.film).length < main.length * 0.6) return null;
      const eps = infos.filter(i => i.ep);
      if (!opts.mixed && eps.length > main.length * 0.7 && new Set(eps.map(i => plain(i.title) + i.season)).size === 1) return { kind: 'season', info: eps[0], season: eps[0].season };
      return { kind: 'films' };
    }

    function itemHtml(f, idx) {
      const isFolder = f.mimeType === FOLDER;
      const href = opts.hrefFor(f);
      const link = f.link ? absLink(f.link) : '';
      const gd = GDOC[f.mimeType];
      const selectable = canPick(f);
      const checked = selectable && selection.has(pickKey(f));
      const size = !isFolder && UI.display_size ? formatSize(f.size) : '';
      const date = UI.display_time ? formatDate(f.modifiedTime) : '';
      const acts = isFolder ? '' : `
        <button class="btn btn-ghost btn-icon act" data-act="copy" title="Copy link">${icon('link')}</button>
        ${UI.display_download ? (gd
          ? `<a class="btn btn-ghost btn-icon act" href="${esc(link)}&fmt=${gd.formats[0]}" title="Export as ${gd.formats[0].toUpperCase()}" download>${icon('download')}</a>`
          : `<a class="btn btn-ghost btn-icon act" href="${esc(link)}" title="Download" download>${icon('download')}</a>`) : ''}`;
      const nameAttrs = href ? `href="${esc(href)}"` : `href="#" data-open="1"`;
      const check = selectable ? `<input type="checkbox" class="check row-check"${checked ? ' checked' : ''} aria-label="Select ${esc(f.name)}">` : '<span class="check-gap"></span>';

      const kind = kindOf(f);
      const thumb = kind === 'image' || kind === 'video' ? picture(thumbUrl(f)) : '';
      if (mode !== 'list') {
        return `<div class="item tile${isFolder ? ' folder' : ''}${checked ? ' selected' : ''}" data-idx="${idx}">
  <a class="tile-media t-${kind}" ${nameAttrs}>${iconFor(f)}${thumb}${kind === 'video' && thumb ? `<span class="tile-play">${icon('play')}</span>` : ''}</a>
  <div class="tile-body">
    ${selectable ? check : ''}
    <a class="tile-name" ${nameAttrs} title="${esc(f.name)}">${esc(f.name)}</a>
    <div class="tile-meta">${esc([size, date].filter(Boolean).join(' · '))}</div>
  </div>
  <div class="tile-acts">${acts}</div>
</div>`;
      }
      return `<div class="item row${checked ? ' selected' : ''}" data-idx="${idx}">
  ${check}
  <a class="row-name" ${nameAttrs} title="${esc(f.name)}"><i class="row-icon${thumb ? ' pic' : ''}">${iconFor(f)}${thumb}</i><span>${esc(f.name)}</span></a>
  <span class="col-size muted">${esc(size)}</span>
  <span class="col-date muted">${esc(date)}</span>
  <span class="row-acts">${acts}</span>
</div>`;
    }

    // Posters: folders, then films (or episodes with their stills), then everything else as a list.
    function postersHtml() {
      const at = new Map(view.map((f, i) => [f, i]));
      const isFilm = f => (f.mimeType === FOLDER ? filmOf(f, segsOf(f)).film || filmOf(f, segsOf(f)).seasonFolder : kindOf(f) === 'video');
      const folders = view.filter(f => f.mimeType === FOLDER && !isFilm(f));
      const others = view.filter(f => f.mimeType !== FOLDER && !isFilm(f));
      const filmFolders = view.filter(f => f.mimeType === FOLDER && isFilm(f));
      let groups = groupFilms(view.filter(f => f.mimeType !== FOLDER && isFilm(f)), segsOf);
      let main;
      if (about.kind === 'season') {
        if (pref.sort.by === 'name') groups = groups.sort((a, b) => pref.sort.dir * (a.info.ep - b.info.ep));
        main = `<div class="episodes">${groups.map(g => episodeHtml(g, opts.hrefFor(g.files[0]), known(about.info, about.season))).join('')}</div>`;
      } else {
        main = '<div class="posters">' + filmFolders.map(f => {
          const info = filmOf(f, segsOf(f));
          if (info.seasonFolder) return filmTile({ href: opts.hrefFor(f), title: f.name, keepTitle: true, info: { ...about.info, film: about.kind === 'show' }, icon: 'folder', meta: ' ' });
          return filmTile({ href: opts.hrefFor(f), title: info.title, keepTitle: !!info.season, info, tip: f.name, icon: 'folder', meta: info.season ? 'Season ' + info.season : '' });
        }).join('') + groups.map(({ info, files: [f, ...rest] }) => filmTile({
          href: opts.hrefFor(f) || '#', key: keyOf(opts.hrefFor(f) || ''), info, tip: f.name, img: thumbUrl(f), title: info.film ? info.title : f.name, tag: [qualityOf(f).label, rest.length ? `${rest.length + 1} versions` : ''].filter(Boolean).join(' · '),
          meta: info.ep ? info.label : '',
        })).join('') + '</div>';
      }
      const list = files => files.map(f => itemHtml(f, at.get(f))).join('');
      if (about.kind === 'season') folders.push(...filmFolders); // not part of the season, so listed beside it
      if (folders.length) main = `<div class="folder-grid">${list(folders)}</div>` + main;
      if (others.length) { mode = 'list'; main += `<h2 class="other-files">Other files</h2>${list(others)}`; mode = 'poster'; }
      return main;
    }
    function drawHero() {
      const box = $('#hero');
      if (mode !== 'poster' || !about?.info) { box.innerHTML = ''; return; }
      const key = question(about.info, about.season);
      if (box.dataset.for === key && box.innerHTML) return;
      const paint = d => {
        if (mySeq !== seq || mode !== 'poster') return;
        if (!d) { box.innerHTML = ''; return; }
        box.dataset.for = key;
        const eps = about.kind === 'season' ? groupFilms(state.items.filter(f => kindOf(f) === 'video'), segsOf).sort((a, b) => a.info.ep - b.info.ep) : [];
        const seen = store.read(SEEN);
        const keys = eps.map(g => keyOf(opts.hrefFor(g.files[0])));
        const on = Math.max(0, keys.findIndex(k => posOf(k)) >= 0 ? keys.findIndex(k => posOf(k)) : keys.findIndex(k => !seen[k]));
        box.innerHTML = hero({
          backdrop: d.backdrop, title: d.title, sub: about.kind === 'season' ? 'Season ' + about.season : '',
          art: `<div class="hero-poster">${icon('film')}${picture(medium(d.poster))}</div>`,
          facts: [imdbLink(d), fact(d.year), fact(runtime(d.runtime)), fact(eps.length ? plural(eps.length, 'episode') : '')], genres: d.genres, plot: d.plot,
          actions: `<div class="film-actions">${eps.length && !UI.disable_player ? `<a class="btn btn-primary play" href="${esc(viewUrl(keys[on]) + '&play=1')}">${icon('play')}${posOf(keys[on]) ? 'Resume' : 'Play'} E${eps[on].info.ep}</a>` : ''}${d.trailer ? `<button class="btn" type="button" data-trailer="${esc(d.trailer)}">${icon('film')}Trailer</button>` : ''}</div>`,
        });
        if (about.kind === 'season') redraw(); // stills and episode titles
      };
      const d = known(about.info, about.season);
      if (d !== undefined) paint(d); else lookup(about.info, about.season).then(paint);
    }

    let view = [];
    function draw() {
      if (mySeq !== seq) return;
      about = describe();
      mode = about ? pref.media : pref.view;
      if (!['list', 'grid'].concat(about ? 'poster' : []).includes(mode)) mode = about ? 'poster' : 'list';
      listingEl.className = 'listing ' + mode;
      $$('[data-view]').forEach(b => { b.classList.toggle('active', b.dataset.view === mode); if (b.dataset.view === 'poster') b.hidden = !about; });
      $$('[data-sort]').forEach(b => { b.classList.toggle('on', pref.sort.by === b.dataset.sort); b.classList.toggle('up', pref.sort.dir > 0); });
      redraw();
      drawHero();
    }
    function redraw() {
      view = sorted();
      if (!state.items.length && state.done) {
        itemsEl.innerHTML = opts.emptyHtml || emptyState('folder', 'This folder is empty');
      } else if (!view.length && filter) {
        itemsEl.innerHTML = emptyState('search', 'No matches', `Nothing here matches “${filter}”.`);
      } else {
        itemsEl.innerHTML = (mode === 'poster' ? postersHtml() : view.map(itemHtml).join('')) + (!state.done ? skeletonRows(2) : '');
        fillTiles(itemsEl);
      }
      const folders = state.items.filter(f => f.mimeType === FOLDER).length;
      const files = state.items.length - folders;
      const bytes = state.items.reduce((s, f) => s + (+f.size || 0), 0);
      const parts = [];
      if (folders) parts.push(plural(folders, 'folder'));
      if (files) parts.push(plural(files, 'file'));
      if (UI.display_size && bytes) parts.push(formatSize(bytes));
      $('#count').textContent = parts.join(' · ') + (state.done ? '' : ' …');
      drawActs();
      updateSelbar();
    }

    async function loadMore() {
      if (loading || state.done || mySeq !== seq) return;
      loading = true;
      setProgress(true);
      try {
        const res = await opts.fetchPage(state.next, state.index);
        if (mySeq !== seq) return;
        if (res?.error?.code === 401) { state.done = true; opts.onPassword?.(res.error.lock); return; }
        const files = res?.data?.files || [];
        state.items.push(...files);
        state.next = res.nextPageToken || null;
        state.index = (res.curPageIndex || 0) + 1;
        state.done = !state.next;
        if (opts.cacheKey) listCache.set(opts.cacheKey, { ...state, items: state.items.slice(), t: Date.now() });
        draw();
        if (state.done) opts.onDone?.(state.items);
      } catch (err) {
        if (mySeq !== seq) return;
        if (!state.items.length) itemsEl.innerHTML = errorState(err);
        else toast(err.message, 'error');
        state.done = true;
      } finally {
        loading = false;
        setProgress(false);
      }
      // Keep filling while the sentinel is still on screen.
      if (!state.done && mySeq === seq && isVisible($('#sentinel'))) loadMore();
    }

    function isVisible(el) {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.top < innerHeight + 600;
    }

    // Events
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) loadMore(); }, { rootMargin: '600px' });
    io.observe($('#sentinel'));
    const stop = () => { if (mySeq !== seq) io.disconnect(); };
    window.addEventListener('popstate', stop, { once: true });

    $('#filter').addEventListener('input', e => { filter = e.target.value.trim().toLowerCase(); redraw(); });
    $('#sort').addEventListener('change', e => { const [by, dir] = e.target.value.split(':'); pref.sort = { by, dir: +dir }; draw(); });
    $$('[data-sort]').forEach(b => b.addEventListener('click', () => {
      const { by, dir } = pref.sort;
      pref.sort = { by: b.dataset.sort, dir: by === b.dataset.sort ? -dir : by === 'name' ? -1 : 1 };
      $('#sort').value = `${pref.sort.by}:${pref.sort.dir}`;
      draw();
    }));
    $$('[data-view]').forEach(b => b.addEventListener('click', () => {
      if (about) pref.media = b.dataset.view; else pref.view = b.dataset.view;
      draw();
    }));

    listingEl.addEventListener('change', e => {
      if (e.target.id === 'select-all') {
        if (e.target.checked) pickAll(); else { view.forEach(f => pick(f, false)); updateSelbar(); }
      } else if (e.target.classList.contains('row-check')) {
        pick(itemOf(e.target.closest('.item')), e.target.checked);
        updateSelbar();
      }
    });
    // While selecting, a click anywhere on an item selects it.
    itemsEl.addEventListener('click', e => {
      if (!selecting() || e.target.closest('.row-check, [data-act], [download]')) return;
      const el = e.target.closest('.item, a.tile, a.ep');
      const f = el && itemOf(el);
      if (!f) return;
      e.preventDefault();
      e.stopPropagation();
      if (canPick(f)) { pick(f, !selection.has(pickKey(f))); updateSelbar(); }
    });
    listingEl.addEventListener('click', e => {
      const itemEl = e.target.closest('.item');
      if (!itemEl) return;
      const f = view[+itemEl.dataset.idx];
      if (!f) return;
      const act = e.target.closest('[data-act]');
      if (act?.dataset.act === 'copy') { e.preventDefault(); copyText(absLink(f.link)); return; }
      if (e.target.closest('[data-open]') && opts.onOpen) { e.preventDefault(); opts.onOpen(f); }
    });

    if (state.items.length) { draw(); if (state.done) opts.onDone?.(state.items); }
    loadMore();
  }

  async function renderMarkdownInto(el, text) {
    await Promise.all([
      loadScript('https://cdn.jsdelivr.net/npm/marked@13.0.3/marked.min.js'),
      loadScript('https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js'),
    ]);
    el.innerHTML = window.DOMPurify.sanitize(window.marked.parse(text));
    el.hidden = false;
  }

  function showFolderMarkdown(items) {
    const mySeq = seq;
    const pick = name => items.find(f => f.name.toLowerCase() === name && f.link);
    const jobs = [];
    if (UI.render_head_md) { const f = pick('head.md'); if (f) jobs.push([f, '#head-md']); }
    if (UI.render_readme_md) { const f = pick('readme.md'); if (f) jobs.push([f, '#readme-md']); }
    jobs.forEach(async ([f, sel]) => {
      try {
        const key = 'gdi-md:' + f.name + f.modifiedTime + f.size;
        let text = sessionStorage.getItem(key);
        if (text === null) {
          const r = await fetch(previewLink(f.link));
          if (!r.ok) return;
          text = await r.text();
          try { sessionStorage.setItem(key, text); } catch (_) { /* quota */ }
        }
        if (mySeq === seq) await renderMarkdownInto($(sel), text);
      } catch (_) { /* optional */ }
    });
  }

  function pageList() {
    const r = route;
    if (r.fallback) {
      setTitle('Shared folder');
      content().innerHTML = listingShell(crumbs([{ label: 'Home', href: '/', icon: 'home' }, { label: 'Shared folder' }]));
      const key = pwKey(r.id);
      runListing({
        fetchPage: (token, index) => post('/0:fallback', { id: r.id, type: 'folder', page_token: token, page_index: index, password: sessionStorage.getItem(key) || '' }),
        onPassword: () => askPassword($('#items'), key),
        hrefFor: f => `/fallback?id=${encodeURIComponent(f.id)}${f.mimeType === FOLDER ? '' : '&a=view'}`,
        cacheKey: 'fb:' + r.id,
        cached: fresh('fb:' + r.id),
        onDone: showFolderMarkdown,
      });
      return;
    }
    const segs = r.path.split('/').filter(Boolean);
    setTitle(segs.length ? safeDecode(segs[segs.length - 1]) : DRIVES[r.drive]);
    content().innerHTML = listingShell(pathCrumbs(r.drive, r.path, false));
    const base = location.pathname;
    const names = pathSegs(r.path);
    if (r.path === '/') driveRows(r.drive);
    runListing({
      fetchPage: (token, index) => post(base, { page_token: token, page_index: index, password: savedPassword(base) }),
      hrefFor: f => base + encodeURIComponent(f.name) + (f.mimeType === FOLDER ? '/' : '?a=view'),
      segs: () => names,
      cacheKey: 'p:' + base,
      cached: fresh('p:' + base),
      onDone: showFolderMarkdown,
      onPassword: lock => askPassword($('#items'), pwKey(`/${r.drive}:${lock || r.path}`)),
    });
  }

  // Rows above a drive's own folder: what this visitor was watching, their list, and the newest videos.
  async function driveRows(drive) {
    if (UI.home_rows === false) return;
    const mySeq = seq;
    const box = $('#rows');
    box.innerHTML = ownRows(drive);
    fillTiles(box);
    const key = 'recent:' + drive;
    let files = fresh(key)?.items;
    if (!files) {
      const res = await post(`/${drive}:recent`, {}, 1).catch(() => null);
      files = res?.files || [];
      if (res) listCache.set(key, { items: files, done: true, t: Date.now() });
    }
    if (mySeq !== seq) return;
    // One tile for each film, and one for each series however many episodes are new.
    const shown = new Map();
    groupFilms(files, f => pathSegs(f.path)).forEach(g => { const k = g.info.ep ? plain(g.info.title) : g; if (!shown.has(k)) shown.set(k, g); });
    if (shown.size < 3) return;
    box.insertAdjacentHTML('beforeend', row('Recently added', [...shown.values()].map(({ info, files: [f] }) => filmTile({ href: f.path + '?a=view', key: f.path, info, img: thumbUrl(f), title: info.film ? info.title : f.name.replace(/\.[^.]+$/, ''), tip: f.name, tag: qualityOf(f).label, meta: info.label }))));
    fillTiles(box);
  }

  function fresh(key) {
    const c = listCache.get(key);
    if (!c || Date.now() - c.t > 5 * 60 * 1000) return null;
    return { items: c.items.slice(), next: c.next, index: c.index, done: c.done };
  }

  function askPassword(box, key) {
    const wrong = sessionStorage.getItem(key) !== null;
    sessionStorage.removeItem(key);
    box.innerHTML = `<form class="password-form" id="pw-form">${icon('lock')}<h3>${wrong ? 'Wrong password, try again' : 'This folder is password protected'}</h3>
      <input type="password" class="input" id="pw" placeholder="Password" autofocus required>
      <button class="btn btn-primary">Unlock</button></form>`;
    $('#pw-form').addEventListener('submit', e => {
      e.preventDefault();
      sessionStorage.setItem(key, $('#pw').value);
      render();
    });
  }

  function pageSearch() {
    const r = route;
    setTitle('Search: ' + r.q);
    content().innerHTML = listingShell(`<div class="page-head"><h1>Results for “${esc(r.q)}”</h1><p class="muted">in ${esc(DRIVES[r.drive] || 'Drive')}</p></div>`);
    $('#filter').placeholder = 'Filter results';
    runListing({
      fetchPage: (token, index) => post(`/${r.drive}:search`, { q: r.q, page_token: token, page_index: index }),
      hrefFor: f => (f.path ? f.path + (f.mimeType === FOLDER ? '' : '?a=view') : null),
      onOpen: openSearchResult,
      segs: f => pathSegs((f.path || '/').replace(/\/$/, '')),
      mixed: true,
      emptyHtml: emptyState('search', 'No results', `Nothing matched “${r.q}”. Try fewer or different words.`),
    });
  }

  async function openSearchResult(f) {
    const isFolder = f.mimeType === FOLDER;
    const fallbackUrl = `/fallback?id=${encodeURIComponent(f.id)}${isFolder ? '' : '&a=view'}`;
    setProgress(true);
    try {
      const r = await fetch(`/${f.rootIdx >= 0 ? f.rootIdx : route.drive}:id2path`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: f.id }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.path) return navigate(d.path + (isFolder ? '' : '?a=view'));
    } catch (_) { /* fall through */ } finally { setProgress(false); }
    navigate(fallbackUrl);
  }

  // ---- File page ----
  const clock = t => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = String(Math.floor(t % 60)).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`; };
  const thumbUrl = (f, big) => (f.hasThumbnail && f.link ? localLink(f.link) + '&thumb=' + (big ? 2 : 1) : '');

  let lastFile = null; // the file just shown, so Play and Back don't ask for it again
  async function pageFile() {
    const r = route;
    const mySeq = seq;
    const key = location.pathname + (r.fallback ? '?id=' + r.id : '');
    if (lastFile?.key === key && Date.now() - lastFile.t < 10 * 60 * 1000) {
      setTitle(lastFile.file.name);
      return showFile(lastFile.file, mySeq);
    }
    const name = r.fallback ? '' : safeDecode(r.path.split('/').pop());
    const listed = r.fallback ? null : fresh('p:' + location.pathname.replace(/[^/]*$/, ''))?.items.find(f => f.name === name && f.link);
    if (listed) { // just seen in its folder, so there is nothing to ask for
      lastFile = { key, file: listed, t: Date.now() };
      setTitle(name);
      return showFile(listed, mySeq);
    }
    setTitle(name || 'File');
    content().innerHTML = `${fileCrumbs()}
<section class="viewer card"><div class="viewer-head">${skeletonRows(1)}</div><div class="viewer-body"><div class="spinner"></div></div></section>`;
    setProgress(true);
    let file;
    try {
      file = r.fallback ? await post('/0:fallback', { id: r.id, password: sessionStorage.getItem(pwKey(r.id)) || '' }) : await post(location.pathname, { password: savedPassword(location.pathname) });
    } catch (err) {
      if (mySeq === seq) $('.viewer').outerHTML = `<section class="card">${errorState(err)}</section>`;
      return;
    } finally { setProgress(false); }
    if (mySeq !== seq) return;
    if (file.error?.code === 401) return askPassword($('.viewer'), pwKey(r.fallback ? r.id : `/${r.drive}:${file.error.lock}`));
    if (file.mimeType === FOLDER) return navigate(location.pathname + '/', true);
    setTitle(file.name);
    lastFile = { key, file, t: Date.now() };
    showFile(file, mySeq);
  }
  const fileCrumbs = () => { const r = parseRoute(); return r.fallback ? crumbs([{ label: 'Home', href: '/', icon: 'home' }, { label: 'File' }]) : pathCrumbs(r.drive, r.path, true); };
  function showFile(file, mySeq) {
    const video = kindOf(file) === 'video';
    if (video && route.play && !UI.disable_player) return openTheater(file, mySeq);
    if (video) return pageFilm(file, mySeq);
    content().innerHTML = fileCrumbs() + '<section class="viewer"></section>';
    renderViewer(file, mySeq);
  }

  // "Open in": only the players that exist on this device.
  // Browsers rewrite "vlc://https://…" to "vlc://https//…", so an address never goes straight after "://".
  // VLC on a computer has no link of its own: it gets a small playlist file, which it opens by default.
  const DEVICE = (ua => /android/i.test(ua) ? 'android' : /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /macintosh/i.test(ua) ? 'mac' : /windows/i.test(ua) ? 'windows' : 'linux')(navigator.userAgent);
  function players(u, name, type) {
    const q = encodeURIComponent(u), title = encodeURIComponent(name);
    const intent = target => u.replace(/^(https?):\/\/(.*)$/, (_, scheme, rest) => `intent://${rest}#Intent;scheme=${scheme};${target}S.title=${title};end`);
    const view = app => intent(`action=android.intent.action.VIEW;type=${type}/*;${app ? `package=${app};` : ''}`);
    const vlc = { label: 'VLC', note: 'Playlist file', file: 'xspf' };
    const mpv = { label: 'mpv', note: 'Needs mpv-handler', href: 'mpv-handler://play/' + btoa(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
    const other = { label: 'Other player', note: 'Playlist file', file: 'm3u8' };
    return {
      android: [
        { label: 'VLC', href: view('org.videolan.vlc') }, { label: 'MX Player', href: view('com.mxtech.videoplayer.ad') }, { label: 'MX Player Pro', href: view('com.mxtech.videoplayer.pro') },
        { label: 'mpv', href: view('is.xyz.mpv') }, { label: '1DM', href: intent('component=idm.internet.download.manager/idm.internet.download.manager.Downloader;') }, { label: 'Other app', href: view('') },
      ],
      ios: [{ label: 'VLC', href: 'vlc-x-callback://x-callback-url/stream?url=' + q }, { label: 'Infuse', href: `infuse://x-callback-url/play?url=${q}&filename=${title}` }, { label: 'nPlayer', href: 'nplayer-' + u }],
      mac: [vlc, { label: 'IINA', href: 'iina://weblink?url=' + q }, mpv, other],
      windows: [vlc, { label: 'PotPlayer', href: 'potplayer:' + u }, mpv, other],
      linux: [vlc, mpv, other],
    }[DEVICE];
  }
  const openInMenu = (file, url, right) => `<div class="menu"><button class="btn" type="button" data-menu>${icon('external')}Open in${icon('down', 'sm')}</button>
          <div class="menu-pop${right ? ' right' : ''}">${players(url, file.name, kindOf(file) === 'audio' ? 'audio' : 'video').map(p => {
            const text = `<span>${esc(p.label)}</span>${p.note ? `<small>${esc(p.note)}</small>` : ''}`;
            return p.file ? `<button class="menu-item" type="button" data-playlist="${p.file}" data-url="${esc(url)}" data-name="${esc(file.name)}">${text}</button>` : `<a class="menu-item" href="${esc(p.href)}" data-native data-app="${esc(p.label)}">${text}</a>`;
          }).join('')}
          <hr class="menu-sep"><button class="menu-item" type="button" data-stream="${esc(url)}"><span>Copy stream link</span></button></div></div>`;

  function savePlaylist(kind, tracks, name) {
    const list = tracks.map(t => ({ url: t.url, title: t.name.replace(/[\r\n]+/g, ' ') }));
    const text = kind === 'xspf'
      ? `<?xml version="1.0" encoding="UTF-8"?>\n<playlist version="1" xmlns="http://xspf.org/ns/0/"><trackList>${list.map(t => `<track><location>${esc(t.url)}</location><title>${esc(t.title)}</title></track>`).join('\n')}</trackList></playlist>\n`
      : `#EXTM3U\n${list.map(t => `#EXTINF:-1,${t.title}\n${t.url}\n`).join('')}`;
    saveText(`${name}.${kind}`, text, kind === 'xspf' ? 'application/xspf+xml' : 'application/vnd.apple.mpegurl');
    toast(`Open the downloaded file to play it${kind === 'xspf' ? ' in VLC' : ''}`, 'ok', 5000);
  }
  function saveText(name, text, type = 'text/plain') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name.replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim();
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  // A link to an app that isn't installed does nothing at all, so say so if the page never loses focus.
  function checkOpened(app) {
    const ac = new AbortController();
    const opened = () => { clearTimeout(timer); ac.abort(); };
    const timer = setTimeout(() => { ac.abort(); if (document.hasFocus()) toast(`Nothing opened? ${app} may not be installed here`, 'error', 5000); }, 2500);
    window.addEventListener('blur', opened, { signal: ac.signal });
    document.addEventListener('visibilitychange', opened, { signal: ac.signal });
  }
  document.addEventListener('click', e => {
    const item = e.target.closest?.('[data-playlist], [data-app], [data-stream]');
    if (!item) return;
    const { playlist, url, name, app, stream } = item.dataset;
    if (playlist) savePlaylist(playlist, [{ url, name }], name.replace(/\.[^.]+$/, ''));
    else if (stream) copyText(stream, 'Stream link copied');
    else checkOpened(app);
  });
  // ---- Many files at once: a folder, or what is selected ----
  const playable = f => (kindOf(f) === 'video' && extOf(f) !== 'm3u8') || kindOf(f) === 'audio';
  const mayDownload = f => f.link && !(kindOf(f) === 'video' && UI.disable_video_download) && !(kindOf(f) === 'audio' && UI.disable_audio_download);
  function bulkMenu(up) {
    if (UI.disable_video_download && UI.disable_audio_download) return '';
    const items = {
      android: [['m3u8', 'Playlist file', 'VLC, MX Player, mpv']],
      ios: [['infuse', 'Infuse', ''], ['m3u8', 'Playlist file', 'VLC']],
    }[DEVICE] || [['xspf', 'VLC', 'Playlist file'], ['m3u8', 'Other player', 'Playlist file']];
    return `<div class="menu"><button class="btn${up ? ' btn-sm' : ''}" type="button" data-menu title="Play all in another player">${icon('external')}<span>${up ? 'Open in' : 'Play all in'}</span>${icon('down', 'sm')}</button><div class="menu-pop${up ? ' up' : ''}">${items.map(([id, label, note]) => `<button class="menu-item" type="button" data-bulk="${id}"><span>${label}</span>${note ? `<small>${note}</small>` : ''}</button>`).join('')}</div></div>`;
  }

  // The files among `items` and in their folders, at any depth: a folder's own files first, then its subfolders.
  const MAX_FOLDERS = 300;
  async function expand(items) {
    const mySeq = seq;
    const found = { files: [], folders: 0, locked: 0, failed: 0, cut: false };
    let free = 5; // folders read at the same time
    const waiting = [];
    const read = async f => {
      if (++found.folders > MAX_FOLDERS || mySeq !== seq) { found.cut = true; return []; }
      if (free) free--; else await new Promise(go => waiting.push(go));
      try { return await folderItems(f.href); } catch (err) { if (err.locked) found.locked++; else found.failed++; return []; } finally { if (waiting.length) waiting.shift()(); else free++; }
    };
    const walk = async list => {
      const inside = await Promise.all(list.filter(f => f.mimeType === FOLDER).map(async f => walk(await read(f))));
      return list.filter(f => f.mimeType !== FOLDER).concat(...inside);
    };
    found.files = await walk(items);
    return found;
  }

  let queue = null; // what "Play all" plays: { kind, items }
  const queued = kind => (queue?.kind === kind && queue.items.some(f => keyOf(f.href) === keyOf(location.pathname + location.search)) ? queue.items : null);
  let working = false;
  async function bulk(does, items) {
    if (working || !items.length) return;
    working = true;
    const mySeq = seq;
    const deep = items.some(f => f.mimeType === FOLDER);
    if (deep) { setProgress(true); toast('Looking through the folders…'); }
    const found = await expand(items).finally(() => { working = false; if (mySeq === seq) setProgress(false); });
    if (mySeq !== seq) return;
    const { files } = found;
    const name = route.page === 'list' && !route.fallback ? segsList().pop() || DRIVES[route.drive] : 'Playlist';
    const missed = [found.locked ? plural(found.locked, 'locked folder') + ' left out' : '', found.failed ? plural(found.failed, 'folder') + ' could not be read' : '', found.cut ? `Only the first ${MAX_FOLDERS} folders are included` : ''].filter(Boolean).join('. ');

    if (does === 'download') {
      const list = files.filter(mayDownload);
      return list.length ? downloadMany(list, missed, name) : toast('Nothing to download here', 'error');
    }
    if (does === 'copy') {
      const links = files.filter(f => f.link).map(f => absLink(f.link));
      return links.length ? copyText(links.join('\n'), plural(links.length, 'link') + ' copied') : toast('No files here', 'error');
    }

    // One version of each film, in the order shown.
    const best = new Set(groupFilms(files.filter(f => kindOf(f) === 'video' && playable(f)), f => pathSegs(f.href || '')).map(g => pickVersion(g.files)));
    const list = files.filter(f => best.has(f) || kindOf(f) === 'audio');
    if (does === 'play') {
      const kind = list.some(f => f.href && best.has(f)) ? 'video' : 'audio';
      const play = files.filter(f => f.href && playable(f) && kindOf(f) === kind); // all versions, for the quality menu
      const first = list.find(f => f.href && kindOf(f) === kind);
      if (!first) return toast('No videos or music here', 'error');
      if (missed) toast(missed, 'error', 5000);
      queue = { kind, items: play, start: true };
      if (!route.fallback) lastFile = { key: keyOf(first.href), file: first, t: Date.now() };
      return navigate(first.href + (kind === 'video' ? '&play=1' : ''));
    }
    const tracks = list.filter(mayDownload).map(f => ({ url: absLink(f.link), name: f.name }));
    if (!tracks.length) return toast('No videos or music here', 'error');
    if (does === 'infuse') {
      checkOpened('Infuse');
      location.href = 'infuse://x-callback-url/play?' + tracks.slice(0, 50).map(t => `url=${encodeURIComponent(t.url)}&filename=${encodeURIComponent(t.name)}`).join('&');
    } else savePlaylist(does, tracks, name);
    if (missed) toast(missed, 'error', 5000);
  }

  function downloadMany(files, missed, name) {
    const url = f => absLink(f.link) + (GDOC[f.mimeType] ? '&fmt=' + GDOC[f.mimeType].formats[0] : '');
    const start = f => {
      const same = new URL(url(f)).origin === location.origin;
      const el = document.createElement(same ? 'a' : 'iframe');
      if (same) { el.href = url(f); el.download = ''; } else { el.hidden = true; el.src = url(f); }
      document.body.appendChild(el);
      if (same) { el.click(); el.remove(); } else setTimeout(() => el.remove(), 60000);
    };
    if (files.length === 1) return start(files[0]);
    const bytes = files.reduce((n, f) => n + (+f.size || 0), 0);
    const m = modal(`<h2>Download ${files.length.toLocaleString()} files?</h2>
      <p>${esc([bytes ? formatSize(bytes) + ' in total' : '', missed].filter(Boolean).join('. '))}</p>
      <p class="muted">Your browser may ask you to allow several downloads. All files are saved in one folder.</p>
      <div class="modal-acts"><button class="btn btn-primary" type="button" data-go>${icon('download')}Download files</button><button class="btn" type="button" data-links>${icon('text')}Save links as a file</button></div>
      <p class="film-note">For many or very large files, save the links and add them to a download manager such as IDM, JDownloader, aria2 or 1DM. It can continue after a break.</p>`, 'ask');
    m.addEventListener('click', async e => {
      if (e.target.closest('[data-links]')) { m.close(); saveText(name + ' links.txt', files.map(url).join('\n') + '\n'); toast('Add the file to your download manager', 'ok', 5000); }
      if (!e.target.closest('[data-go]')) return;
      m.close();
      const note = toast(`Starting ${files.length} downloads. Keep this page open`, 'ok', files.length * 1000 + 1500);
      for (let i = 0; i < files.length; i++) {
        start(files[i]);
        $('span', note).textContent = i + 1 < files.length ? `Started ${i + 1} of ${files.length} downloads. Keep this page open` : 'All downloads started';
        if (i + 1 < files.length) await sleep(1000); // browsers drop downloads that start together
      }
    });
  }
  const segsList = () => (route.path || '').split('/').filter(Boolean).map(safeDecode);
  const detailUrl = () => location.pathname + (route.fallback ? `?id=${encodeURIComponent(route.id)}&a=view` : '?a=view');

  const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const segsHere = () => (route.fallback ? [] : pathSegs(location.pathname));

  // One episode: its still, name, length and plot. `d` has the season's details once they are known.
  function episodeHtml(g, href, d, current) {
    const f = g.files[0];
    const e = (d?.episodes || []).find(x => x.n === g.info.ep) || {};
    const key = keyOf(href || '');
    const at = posOf(key);
    const seen = store.read(SEEN)[key];
    const min = minutesOf(f) || d?.runtime;
    return `<a class="ep${current ? ' current' : ''}" href="${esc(href)}" title="${esc(f.name)}">
  <span class="tile-media">${icon('film')}${picture(e.image || thumbUrl(f))}<span class="tile-play">${icon('play')}</span>${at?.d ? `<span class="bar"><i style="width:${((at.t / at.d) * 100).toFixed(1)}%"></i></span>` : seen ? `<span class="tile-seen" title="Watched">${icon('check')}</span>` : ''}</span>
  <span class="ep-text"><b>${g.info.ep}. ${esc(e.title || g.info.sub || 'Episode ' + g.info.ep)}</b><span class="muted">${esc([runtime(min), g.files.map(x => qualityOf(x).label).filter(Boolean).join(', '), UI.display_size ? formatSize(f.size) : ''].filter(Boolean).join(' · '))}</span>${e.plot ? `<span class="ep-plot">${esc(e.plot)}</span>` : ''}</span></a>`;
  }

  // ---- Video page: poster, details, versions and actions. Play opens the full-window player. ----
  function pageFilm(file, mySeq) {
    const info = filmOf(file, segsHere());
    const canPlay = !UI.disable_player;
    const url = absLink(file.link);
    const key = posKey();
    const s = { d: known(info, info.season), versions: [file], groups: [], subs: [] };
    content().innerHTML = '<div class="film"><div id="film-top"></div><div id="film-eps"></div><div id="film-info"></div><div id="film-more"></div></div>';
    const film = $('.film');

    function top() {
      const d = s.d || {};
      const ep = info.ep && (d.episodes || []).find(e => e.n === info.ep);
      const at = canPlay && PLAYER.remember_position !== false ? resumeAt(s.versions, key) : null;
      const min = minutesOf(file) || (info.ep ? 0 : d.runtime) || d.runtime || Math.round((at?.d || 0) / 60);
      const left = min && at ? Math.max(1, min - Math.round(at.t / 60)) : min;
      const playUrl = esc(detailUrl() + '&play=1');
      const thumb = UI.poster || thumbUrl(file, true);
      const wide = !d.poster && (s.d !== undefined || !thumb); // no poster found: use the picture from the video
      const art = `${icon('film')}${wide ? picture(thumb) : picture(medium(d.poster))}`;
      const seen = store.read(SEEN)[key], listed = store.read(LIST)[key];
      const labels = versionLabels(s.versions);
      const plainPlayer = (PLAYER.player || 'movi') !== 'movi' && /^(mkv|avi|wmv|flv|rmvb?|asf)$/.test(extOf(file));
      const tags = [...new Set([qualityOf(file).label, ...info.tags.filter(t => !/^\d+p$|^4k$|^uhd$/i.test(t))].filter(Boolean))];
      $('#film-top').innerHTML = hero({
        crumbs: route.fallback ? crumbs([{ label: 'Home', href: '/', icon: 'home' }, { label: info.title }]) : pathCrumbs(route.drive, route.path, true),
        backdrop: d.backdrop, wide, title: d.title || info.title,
        art: canPlay ? `<a class="hero-poster${s.d === undefined ? ' loading' : ''}" href="${playUrl}" aria-label="Play">${art}<span class="film-play">${icon('play')}</span></a>` : `<div class="hero-poster">${art}</div>`,
        sub: info.ep ? [info.label, ep?.title || info.sub].filter(Boolean).join(' · ') : '',
        facts: [imdbLink(s.d), fact(info.ep && ep?.date ? formatDate(ep.date) : d.year || info.year), fact(runtime(min)), ...tags.map(t => `<b class="tag">${esc(t)}</b>`), canPlay && left ? `<span title="If you start now">Ends at ${esc(timeFmt.format(Date.now() + left * 60000))}</span>` : ''],
        genres: d.genres, plot: ep?.plot || d.plot,
        actions: `${s.versions.length > 1 ? `<div class="versions" role="group" aria-label="Quality"><span>Quality</span>${s.versions.map((v, i) => `<a class="chip${v.name === file.name ? ' on' : ''}" href="${esc(v.href)}" data-version title="${esc(v.name)}">${esc(labels[i])}${UI.display_size && !labels[i].includes('·') ? `<small>${esc(formatSize(v.size))}</small>` : ''}</a>`).join('')}</div>` : ''}
      <div class="film-actions">
        ${canPlay ? `<a class="btn btn-primary play" href="${playUrl}">${icon('play')}${at ? 'Resume' : 'Play'}</a>` : ''}
        ${d.trailer ? `<button class="btn" type="button" data-trailer="${esc(d.trailer)}">${icon('film')}Trailer</button>` : ''}
        ${UI.disable_video_download ? '' : `<a class="btn" href="${esc(url)}" download>${icon('download')}Download</a>${openInMenu(file, url)}`}
        ${route.fallback || UI.home_rows === false ? '' : `<button class="btn btn-icon toggle${listed ? ' on' : ''}" type="button" data-do="list" title="${listed ? 'Remove from My list' : 'Add to My list'}" aria-pressed="${!!listed}">${icon('bookmark')}</button>`}
        <button class="btn btn-icon toggle${seen ? ' on' : ''}" type="button" data-do="seen" title="${seen ? 'Mark as not watched' : 'Mark as watched'}" aria-pressed="${!!seen}">${icon('check')}</button>
        <div class="menu"><button class="btn btn-icon" type="button" data-menu title="More" aria-label="More">${icon('more')}</button><div class="menu-pop right">
          ${at ? `<button class="menu-item" type="button" data-do="restart">${icon('restart')}Play from the beginning</button>` : ''}
          ${UI.disable_video_download ? '' : `<button class="menu-item" type="button" data-do="copy">${icon('link')}Copy download link</button>`}
          <button class="menu-item" type="button" data-do="share">${icon('copy')}Copy page link</button>
          ${UI.movie_info !== false && !route.fallback ? `<button class="menu-item" type="button" data-do="match">${icon('search')}${s.d ? 'Wrong title?' : 'Find film details'}</button>` : ''}
        </div></div>
      </div>
      ${at?.d ? `<p class="hero-left"><span class="bar"><i style="width:${((at.t / at.d) * 100).toFixed(1)}%"></i></span>${esc(clock(at.t))} of ${esc(clock(at.d))}</p>` : ''}
      ${plainPlayer ? `<p class="film-note">Browsers can't play every ${esc(extOf(file).toUpperCase())} file. If it doesn't play, use “Open in”.</p>` : ''}`,
      });
    }
    function about() {
      const d = s.d || {};
      const people = [['Director', d.director], ['Writer', d.writer], ['Cast', d.cast], ['Country', d.country], ['Awards', d.awards]];
      const { width, height } = file.videoMediaMetadata || {};
      const facts = [['Name', file.name], ['Size', formatSize(file.size)], ['Picture', width && height ? `${width} × ${height}` : ''], ['Length', runtime(minutesOf(file))], ['Added', formatDate(file.createdTime || file.modifiedTime)], ['Subtitles', s.subs.map(x => x.name).join(', ')]];
      const list = (title, rows) => { const have = rows.filter(([, v]) => v && v.length); return have.length ? `<div><h2>${title}</h2><dl>${have.map(([k, v]) => `<dt>${k}</dt><dd>${esc(Array.isArray(v) ? v.join(', ') : v)}</dd>`).join('')}</dl></div>` : ''; };
      $('#film-info').innerHTML = `<section class="film-info">${list('Details', people)}${list('File', facts)}</section>`;
    }
    function others() {
      const mine = g => g.files.some(f => f.name === file.name);
      const eps = info.ep ? s.groups.filter(g => g.info.ep && g.info.season === info.season && plain(g.info.title) === plain(info.title)).sort((a, b) => a.info.ep - b.info.ep) : [];
      $('#film-eps').innerHTML = eps.length > 1 ? `<section class="row-section"><div class="row-head"><h2>Season ${info.season}</h2></div><div class="episodes">${eps.map(g => episodeHtml(g, g.files[0].href, s.d, mine(g))).join('')}</div></section>` : '';
      const at = s.groups.findIndex(mine);
      const rest = s.groups.slice(at + 1).concat(s.groups.slice(0, Math.max(at, 0))).filter(g => !eps.includes(g)).slice(0, 40);
      const wide = !info.film;
      $('#film-more').innerHTML = row('More in this folder', rest.map(({ info: i, files: [f] }) => filmTile({ href: f.href, key: keyOf(f.href), info: i, wide, img: thumbUrl(f), title: i.film ? i.title : f.name.replace(/\.[^.]+$/, ''), tip: f.name, tag: qualityOf(f).label, meta: i.label || (wide && UI.display_size ? formatSize(f.size) : '') })));
      fillTiles($('#film-more'));
    }
    const live = fn => v => { if (mySeq === seq) fn(v); };

    film.addEventListener('click', e => {
      const v = e.target.closest('[data-version]');
      if (v && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); return navigate(v.getAttribute('href'), true); }
      const does = e.target.closest('[data-do]')?.dataset.do;
      const d = s.d || {};
      if (does === 'copy') copyText(url);
      if (does === 'share') copyText(location.origin + detailUrl(), 'Page link copied');
      if (does === 'restart') { s.versions.forEach(x => store.set(POS_KEY, x.href ? keyOf(x.href) : key)); navigate(detailUrl() + '&play=1'); }
      if (does === 'seen') { const on = !store.read(SEEN)[key]; store.set(SEEN, key, on && Date.now(), 1000); if (on) store.set(POS_KEY, key); toast(on ? 'Marked as watched' : 'Marked as not watched'); top(); }
      if (does === 'list') { const on = !store.read(LIST)[key]; store.set(LIST, key, on && { w: Date.now(), n: d.title || info.title, s: info.label, i: d.poster || '' }); toast(on ? 'Added to My list' : 'Removed from My list'); top(); }
      if (does === 'match') fixMatch(info, () => render());
      if (does) $$('.menu.open').forEach(m => m.classList.remove('open'));
    });

    top(); about();
    lookup(info, info.season).then(live(d => { if (s.d === undefined || d) { s.d = d; top(); about(); if (info.ep) others(); } }));
    findSubtitles(file).then(live(x => { s.subs = x; if (x.length) about(); })).catch(() => { /* optional */ });
    siblings('video').then(live(all => {
      s.groups = groupFilms(all, segsHere);
      s.versions = s.groups.find(g => g.files.some(f => f.name === file.name))?.files || [file];
      if (s.versions.length > 1) top();
      others();
    })).catch(() => { /* optional */ });
  }

  // Choose the right film by hand; remembered in this browser.
  function fixMatch(info, done) {
    const m = modal(`<h2>Which title is this?</h2><p class="muted">Your choice is saved in this browser. To set it for every visitor, add the IMDb ID to the file name, like <code>${esc(info.title)} {tt1234567}</code>.</p>
      <form class="match-form"><input class="input" type="search" value="${esc(info.title)}" aria-label="Title" autofocus><button class="btn btn-primary">Search</button></form>
      <div class="match-list"></div>
      <div class="match-end"><button class="btn btn-ghost" type="button" data-pick="none">Show no details</button>${store.read(MATCH_KEY)[matchKey(info)] ? '<button class="btn btn-ghost" type="button" data-pick="auto">Match automatically</button>' : ''}</div>`, 'match');
    const list = $('.match-list', m);
    const find = async () => {
      list.innerHTML = '<div class="spinner"></div>';
      const r = await fetch(`/${route.drive || 0}:movie?${new URLSearchParams({ find: $('.input', m).value, type: info.type })}`).then(x => x.json()).catch(() => ({}));
      list.innerHTML = r.results?.length ? r.results.map(x => `<button type="button" class="tile poster" data-pick="${esc(x.id)}" data-type="${esc(x.type)}"><span class="tile-media">${icon('film')}${picture(x.poster)}</span><span class="tile-body"><span class="tile-name">${esc(x.title)}</span><span class="tile-meta">${esc([x.year, x.type === 'series' ? 'Series' : ''].filter(Boolean).join(' · '))}</span></span></button>`).join('') : emptyState('search', 'Nothing found', 'Try fewer words, or the original title.');
    };
    $('form', m).addEventListener('submit', e => { e.preventDefault(); find(); });
    m.addEventListener('click', e => {
      const p = e.target.closest('[data-pick]');
      if (!p) return;
      const id = p.dataset.pick;
      store.set(MATCH_KEY, matchKey(info), id === 'auto' ? null : id === 'none' ? 'none' : { id, type: p.dataset.type });
      m.close();
      done();
    });
    find();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-trailer]');
    if (b) modal(`<iframe src="https://www.youtube-nocookie.com/embed/${esc(b.dataset.trailer)}?autoplay=1&rel=0" title="Trailer" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`, 'trailer');
  });

  // Where to continue: the latest position among a video's versions.
  function resumeAt(versions, key) {
    return [...versions.map(v => (v.href ? keyOf(v.href) : key)), key].map(posOf).filter(p => p && p.t).sort((a, b) => b.w - a.w)[0] || null;
  }

  // ---- Full-window player ----
  // Panels drawn over the picture. Movi keeps them inside its own shadow tree (so they work in
  // fullscreen), where the page's stylesheet doesn't reach, so they bring their own.
  const PANEL_CSS = `
.gp{position:absolute;inset:0;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#f3f4f6;text-align:left}
.gp *{box-sizing:border-box}.gp button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0;text-align:left}
.gp button:focus-visible{outline:2px solid #fff;outline-offset:2px}.gp svg{width:20px;height:20px;flex:none}
.gp-corner{position:static}.gp-shade{position:absolute;inset:0;background:rgba(0,0,0,.45)}
.gp-side{position:absolute;inset:0 0 0 auto;width:min(430px,100%);display:flex;flex-direction:column;background:rgba(24,25,28,.96);animation:gp-in .22s cubic-bezier(.2,.8,.2,1)}
.gp-side header{display:flex;align-items:center;justify-content:space-between;padding:18px 20px 12px;font-size:17px;font-weight:600}
.gp-side header button{width:40px;height:40px;border-radius:50%;display:grid;place-items:center}.gp-side header button:hover{background:rgba(255,255,255,.12)}
.gp-list{overflow:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.25) transparent;padding:0 12px 104px;flex:1;overscroll-behavior:contain}
.gp-item{display:grid;grid-template-columns:132px minmax(0,1fr);gap:12px;align-items:center;width:100%;padding:8px!important;border-radius:10px}
.gp-item:hover{background:rgba(255,255,255,.08)!important}.gp-item[aria-current=true]{background:rgba(255,255,255,.13)!important}
.gp-pic{position:relative;display:grid;place-items:center;aspect-ratio:16/9;border-radius:7px;overflow:hidden;background:#33363b;color:#9aa0a8}
.gp-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.gp-pic i{position:absolute;left:0;bottom:0;height:3px;background:var(--gp-accent)}
.gp-item b{display:block;font-weight:550;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.gp small{font-size:12.5px;color:#b4b9c0}
.gp-card{display:flex;align-items:center;gap:14px;width:min(420px,calc(100vw - 32px));padding:10px;border-radius:14px;background:rgba(24,25,28,.95);box-shadow:0 12px 32px rgba(0,0,0,.4);animation:gp-up .25s cubic-bezier(.2,.8,.2,1)}
.gp-card .gp-pic{width:136px;flex:none}.gp-card b{display:block;margin:1px 0 9px;font-size:14.5px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.gp-btns{display:flex;gap:8px}.gp .gp-btn{height:34px;padding:0 14px;border-radius:9px;background:rgba(255,255,255,.14);font-weight:550;display:inline-flex;align-items:center;gap:8px}
.gp .gp-btn:hover{background:rgba(255,255,255,.24)}.gp .gp-btn.main{background:#fff;color:#17181b}.gp .gp-btn.main:hover{background:#e3e5e8}
.gp-skip{height:44px!important;padding:0 20px!important;border-radius:11px!important;background:#fff!important;color:#17181b!important;font-size:15px;box-shadow:0 8px 24px rgba(0,0,0,.35);animation:gp-up .25s cubic-bezier(.2,.8,.2,1)}
.gp-still{display:flex;flex-direction:column;justify-content:center;padding:0 40% 0 max(5%,28px);background:linear-gradient(90deg,rgba(0,0,0,.82),rgba(0,0,0,.45) 55%,transparent);animation:gp-fade .5s}
.gp-still img{max-width:min(320px,60%);max-height:110px;object-fit:contain;object-position:left;margin-bottom:18px}
.gp-still h2{margin:0 0 6px;font-size:clamp(24px,3.4vw,42px);line-height:1.12;letter-spacing:-.02em}.gp-still h3{margin:0 0 6px;font-size:clamp(17px,1.8vw,22px);font-weight:600}
.gp-still p{margin:8px 0 0;font-size:clamp(14px,1.25vw,17px);line-height:1.55;max-width:62ch;color:#dfe2e6;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}
@media(max-width:640px){.gp-still{padding:0 12% 0 24px}.gp-item{grid-template-columns:108px minmax(0,1fr)}.gp-card .gp-pic{width:104px}}
@keyframes gp-in{from{transform:translateX(40px);opacity:0}}@keyframes gp-up{from{transform:translateY(14px);opacity:0}}@keyframes gp-fade{from{opacity:0}}
@media(prefers-reduced-motion:reduce){.gp *,.gp{animation:none!important}}`;
  function panel(html, cls = '') {
    const el = document.createElement('div');
    el.className = 'gp ' + cls;
    el.style.setProperty('--gp-accent', getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#2e90d1');
    el.innerHTML = `<style>${PANEL_CSS}</style>${html}`;
    return el;
  }

  const QUALITY_KEY = 'gdi-quality'; // the picture height the visitor last chose
  // The version of a film to open: the quality chosen before if there is one, otherwise the best.
  function pickVersion(files) {
    const want = +localStorage.getItem(QUALITY_KEY) || 0;
    return (want && files.find(f => qualityOf(f).height <= want)) || files[0];
  }

  // What is playing: { file, group, groups, d }. Shared by the player, its panels and the saved position.
  let watch = null;
  const headline = (info, d) => ({
    title: d?.title || info.title,
    sub: info.ep ? [info.label, (d?.episodes || []).find(e => e.n === info.ep)?.title || info.sub].filter(Boolean).join(' · ') : '',
    image: (d?.episodes || []).find(e => e.n === info.ep)?.image || small(d?.backdrop) || '',
  });
  const groupIndex = () => watch.groups.indexOf(watch.group);

  async function openTheater(file, mySeq) {
    const box = document.createElement('div');
    box.className = 'theater';
    const info = filmOf(file, segsHere());
    box.innerHTML = `<div class="stage" id="preview"><div class="spinner"></div></div>
<div class="theater-top"><button class="btn btn-ghost btn-icon" id="theater-back" aria-label="Back">${icon('back')}</button><span>${esc([info.title, headline(info, known(info, info.season)).sub].filter(Boolean).join(' · '))}</span></div>`;
    content().innerHTML = '';
    document.body.appendChild(box);
    document.body.classList.add('theater-on');
    let idle;
    const wake = () => {
      box.classList.remove('idle');
      clearTimeout(idle);
      idle = setTimeout(() => { if (!box.querySelector('.spinner, .empty, .gp')) box.classList.add('idle'); }, 3000);
    };
    const onKey = e => { if (e.key === 'Escape' && !document.fullscreenElement && !e.defaultPrevented) leaveTheater(); };
    ['pointermove', 'pointerdown', 'keydown'].forEach(n => box.addEventListener(n, wake));
    document.addEventListener('keydown', onKey);
    wake();
    $('#theater-back').addEventListener('click', leaveTheater);
    onLeave(() => {
      clearTimeout(idle);
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('theater-on');
      box.remove();
      watch = null;
    });
    const list = queued('video');
    const all = list || await withTimeout(siblings('video'), 5000, []);
    if (mySeq !== seq) return;
    const groups = groupFilms(all.filter(f => extOf(f) !== 'm3u8'), list ? f => pathSegs(f.href) : segsHere);
    let group = groups.find(g => g.files.some(f => (list ? keyOf(f.href) === keyOf(location.pathname + location.search) : f.name === file.name)));
    if (!group) { group = { info, files: [file] }; groups.length = 0; groups.push(group); }
    watch = { file, group, groups, all: !!list, d: known(info, info.season) };
    lookup(info, info.season).then(d => { if (watch?.group === group) watch.d = d; });
    const stage = $('#preview');
    previewVideo(stage, file, absLink(file.link), mySeq).catch(err => { if (mySeq === seq) stage.innerHTML = errorState(err); });
  }
  // Closing the player always lands on the details of the video that was playing.
  function leaveTheater() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (history.state?.film) { landOn = detailUrl(); history.back(); } else navigate(detailUrl(), true);
  }

  // Panels over the picture, for any player: `surface` shows and hides them, `go` plays another group.
  function playerExtras(video, surface, go) {
    const root = $('.theater');
    // Screen readers hear the new time after a jump.
    const live = Object.assign(document.createElement('div'), { className: 'sr-only' });
    live.setAttribute('role', 'status');
    root.append(live);
    let sayTimer;
    const sayTime = () => { clearTimeout(sayTimer); sayTimer = setTimeout(() => { live.textContent = `${clock(video.currentTime)} of ${clock(video.duration || 0)}`; }, 700); };
    const next = () => watch.groups[groupIndex() + 1];
    const follow = () => { const n = next(); return watch.all || (watch.group.info.ep && n?.info.ep) ? n : null; }; // episodes follow on; films only with "Play all"
    const pic = (g, d) => headline(g.info, d).image || thumbUrl(g.files[0]);
    let open = '', hidden = null, stillTimer;
    const hide = id => { surface.hide(id); if (open === id) open = ''; };

    // Everything in this folder, or the season's episodes.
    function toggleList() {
      if (open === 'list') return hide('list');
      hide('still');
      const d = watch.d;
      const now = groupIndex();
      const el = panel(`<div class="gp-shade" data-x></div><aside class="gp-side" role="dialog" aria-label="Videos in this folder"><header>${watch.all ? 'Playing all' : watch.group.info.ep ? 'Season ' + watch.group.info.season : 'In this folder'}<button data-x aria-label="Close">${icon('x')}</button></header><div class="gp-list">${watch.groups.map((g, i) => {
        const h = headline(g.info, plain(g.info.title) === plain(watch.group.info.title) ? d : known(g.info, g.info.season));
        const at = posOf(keyOf(g.files[0].href || ''));
        return `<button class="gp-item" data-i="${i}" aria-current="${i === now}"><span class="gp-pic">${icon('film')}${picture(h.image && g.info.ep ? h.image : thumbUrl(g.files[0]) || h.image)}${at?.d ? `<i style="width:${(at.t / at.d) * 100}%"></i>` : ''}</span><span><b>${esc(g.info.ep ? h.sub.replace(/^S\d+ E(\d+)( · )?/, (m, n, dot) => (dot ? n + '. ' : 'Episode ' + n)) : h.title)}</b><small>${esc([runtime(minutesOf(g.files[0])), g.files.map(f => qualityOf(f).label).filter(Boolean).join(', '), i === now ? 'Playing' : ''].filter(Boolean).join(' · '))}</small></span></button>`;
      }).join('')}</div></aside>`);
      el.addEventListener('click', e => {
        e.stopPropagation();
        if (e.target.closest('[data-x]')) return hide('list');
        const b = e.target.closest('[data-i]');
        if (b) { hide('list'); if (+b.dataset.i !== groupIndex()) go(+b.dataset.i); }
      });
      surface.show('list', el, 'fill');
      open = 'list';
      const cur = $('[aria-current=true]', el);
      cur?.scrollIntoView({ block: 'center' });
      cur?.focus({ preventScroll: true });
    }

    // "Up next" near the end of an episode.
    function showNext() {
      const n = follow();
      if (!n || hidden === watch.group || open === 'next') return;
      if (open === 'skip') hide('skip');
      if (open) return;
      const h = headline(n.info, watch.d);
      const el = panel(`<div class="gp-card" role="dialog" aria-label="Up next"><span class="gp-pic">${icon('film')}${picture(pic(n, watch.d))}</span><span><small>Up next</small><b>${esc(h.sub || h.title)}</b><span class="gp-btns"><button class="gp-btn main" data-go>Play now</button><button class="gp-btn" data-no>Hide</button></span></span></div>`, 'gp-corner');
      el.addEventListener('click', e => {
        e.stopPropagation();
        if (e.target.closest('[data-go]')) { hide('next'); go(groupIndex() + 1); }
        if (e.target.closest('[data-no]')) { hidden = watch.group; hide('next'); }
      });
      surface.show('next', el, 'bottom-end');
      open = 'next';
    }

    // Skip buttons for files whose chapters mark an intro, a recap or the credits.
    function chapterNow(t) {
      const list = surface.chapters?.() || [];
      const c = list.find((x, i) => t >= x.start && t < (x.end || list[i + 1]?.start || Infinity) - 1);
      const name = String(c?.title || '').trim();
      const kind = /^(intro|opening|op|title sequence|opening credits|main titles?)\b/i.test(name) ? 'intro' : /\b(recap|previously)\b/i.test(name) ? 'recap' : /^(end(ing)? credits|credits|ending|outro|ed)\b/i.test(name) ? 'credits' : '';
      return kind ? { kind, end: c.end || list[list.indexOf(c) + 1]?.start } : null;
    }
    function tick() {
      const t = video.currentTime, d = video.duration;
      if (!watch || !d || !isFinite(d)) return;
      const c = chapterNow(t);
      if (follow() && d > 40 && (d - t <= 20 || c?.kind === 'credits')) return showNext();
      if (open === 'next') hide('next');
      if (c && c.end && c.kind !== 'credits') {
        if (open) return;
        const el = panel(`<button class="gp-btn gp-skip">Skip ${c.kind}${icon('next')}</button>`, 'gp-corner');
        el.addEventListener('click', e => { e.stopPropagation(); video.currentTime = c.end; hide('skip'); });
        surface.show('skip', el, 'bottom-end');
        open = 'skip';
      } else if (open === 'skip') hide('skip');
    }

    // Left paused for a moment: say what this is.
    function still() {
      clearTimeout(stillTimer);
      if (open === 'still') hide('still');
      if (!video.paused || video.ended || !watch?.d) return;
      stillTimer = setTimeout(() => {
        if (!watch?.d || !video.paused || open || !(video.currentTime > 0)) return;
        const { d, group: { info } } = watch;
        const h = headline(info, d);
        const plot = (d.episodes || []).find(e => e.n === info.ep)?.plot || d.plot;
        surface.show('still', panel(`${d.logo ? `<img src="${esc(d.logo)}" alt="" referrerpolicy="no-referrer" onerror="this.nextElementSibling.hidden=false;this.remove()"><h2 hidden>${esc(h.title)}</h2>` : `<h2>${esc(h.title)}</h2>`}${h.sub ? `<h3>${esc(h.sub)}</h3>` : ''}<small>${esc([d.year, runtime(Math.round(video.duration / 60)), d.rating ? 'IMDb ' + d.rating.toFixed(1) : '', (d.genres || []).slice(0, 3).join(', ')].filter(Boolean).join('  ·  '))}</small><p>${esc(plot)}</p>`, 'gp-still'), 'fill', false);
        open = 'still';
      }, 5000);
    }
    video.addEventListener('timeupdate', tick);
    ['pause', 'play', 'seeking'].forEach(n => video.addEventListener(n, still));
    ['pointermove', 'pointerdown', 'keydown'].forEach(n => root.addEventListener(n, still));
    const onKey = e => {
      if (e.key === 'Escape' && open === 'list') { e.preventDefault(); e.stopPropagation(); hide('list'); }
      if (e.key.toLowerCase() === 'e' && !e.ctrlKey && !e.metaKey && !e.altKey && watch?.groups.length > 1) toggleList();
      if (/^(Arrow(Left|Right)|Home|End|[jl\d])$/i.test(e.key)) sayTime();
    };
    document.addEventListener('keydown', onKey, true);
    onLeave(() => { clearTimeout(stillTimer); clearTimeout(sayTimer); document.removeEventListener('keydown', onKey, true); });
    return { toggleList, follow, sayTime, reset() { ['list', 'next', 'skip', 'still'].forEach(hide); hidden = null; } };
  }

  function viewerHead(file) {
    const kind = kindOf(file);
    const url = absLink(file.link);
    const gd = GDOC[file.mimeType];
    const noDownload = kind === 'audio' && UI.disable_audio_download;
    const meta = [gd ? gd.name : extOf(file).toUpperCase(), formatSize(file.size), formatDate(file.modifiedTime, true)].filter(Boolean);

    let actions = '';
    if (gd) {
      actions = gd.formats.map((ext, i) => `<a class="btn${i === 0 ? ' btn-primary' : ''}" href="${esc(url)}&fmt=${ext}" download>${icon('download')}${ext.toUpperCase()}</a>`).join('');
    } else if (!noDownload) {
      actions = `<a class="btn btn-primary" href="${esc(url)}" download>${icon('download')}Download</a>
        <button class="btn" data-copy="${esc(url)}">${icon('link')}Copy link</button>
        ${kind === 'audio' ? openInMenu(file, url, true) : ''}`;
    }

    return `<div class="viewer-title">${iconFor(file)}<div><h1 title="${esc(file.name)}">${esc(file.name)}</h1><p class="muted">${esc(meta.join(' · '))}</p></div></div>
    <div class="viewer-actions">${actions}</div>`;
  }
  function renderViewer(file, mySeq) {
    const kind = kindOf(file);
    const url = absLink(file.link);
    const gd = GDOC[file.mimeType];
    $('.viewer').outerHTML = `<section class="viewer card">
  <div class="viewer-head">${viewerHead(file)}</div>
  <div class="viewer-body" id="preview"></div>
</section>`;
    $('.viewer').addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copyText(b.dataset.copy); });

    const box = $('#preview');
    const previewers = { audio: previewAudio, image: previewImage, pdf: previewPdf, code: previewText };
    if (gd) box.innerHTML = emptyState(gd.icon, 'Export to download', `${gd.name}s can't be previewed here. Choose a format above.`);
    else if (previewers[kind] && !(UI.disable_player && kind === 'audio')) {
      Promise.resolve(previewers[kind](box, file, url, mySeq)).catch(err => { if (mySeq === seq) box.innerHTML = errorState(err); });
    }
    else box.innerHTML = emptyState(kind === 'file' ? 'file' : kind, 'No preview available', kind === 'audio' && UI.disable_audio_download ? '' : 'Download the file to open it.');
  }

  // Everything in one folder, given its address.
  async function folderItems(href) {
    const id = href.startsWith('/fallback') && new URLSearchParams(href.split('?')[1]).get('id');
    const key = id ? 'fb:' + id : 'p:' + href;
    const cached = fresh(key);
    const at = f => ({ ...f, href: id ? `/fallback?id=${encodeURIComponent(f.id)}${f.mimeType === FOLDER ? '' : '&a=view'}` : href + encodeURIComponent(f.name) + (f.mimeType === FOLDER ? '/' : '?a=view') });
    const byName = list => list.map(at).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (cached?.done) return byName(cached.items);
    const items = [];
    let token = null, index = 0;
    for (let i = 0; i < 20; i++) {
      const page = { page_token: token, page_index: index };
      const res = id ? await post('/0:fallback', { ...page, id, type: 'folder', password: sessionStorage.getItem(pwKey(id)) || '' }) : await post(href, { ...page, password: savedPassword(href) });
      if (res?.error?.code === 401) throw Object.assign(new Error('Password needed'), { locked: true });
      items.push(...(res?.data?.files || []));
      token = res.nextPageToken; index = (res.curPageIndex || 0) + 1;
      if (!token) break;
    }
    listCache.set(key, { items, next: token || null, index, done: !token, t: Date.now() });
    return byName(items);
  }

  // Siblings of the current file (for galleries, playlists and subtitles), from the parent folder.
  // `kind` is a kindOf() value or a filter function.
  async function siblings(kind) {
    if (route.fallback) return [];
    const parent = location.pathname.replace(/[^/]*$/, '');
    const items = await folderItems(parent);
    const keep = typeof kind === 'function' ? kind : f => kindOf(f) === kind;
    return items.filter(keep).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map(f => ({ ...f, href: parent + encodeURIComponent(f.name) + '?a=view' }));
  }

  // ---- Subtitles: .srt/.vtt/.ass/.ssa files next to the video ----
  const SUB_EXT = /\.(srt|vtt|ass|ssa)$/i;
  function langLabel(code) {
    if (!/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(code)) return '';
    try { const n = new Intl.DisplayNames([navigator.language || 'en'], { type: 'language' }).of(code); return n && n.toLowerCase() !== code.toLowerCase() ? n : ''; } catch (_) { return ''; }
  }
  async function findSubtitles(file) {
    if (PLAYER.subtitles === false || route.fallback) return [];
    const subs = await siblings(f => SUB_EXT.test(f.name));
    if (!subs.length) return [];
    const base = file.name.replace(/\.[^.]+$/, '').toLowerCase();
    let found = subs.filter(s => s.name.toLowerCase().startsWith(base));
    let named = true;
    if (!found.length && (await siblings('video')).length === 1) { found = subs; named = false; }
    const userLang = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return found.map(s => {
      const rest = named ? s.name.slice(base.length).replace(SUB_EXT, '').replace(/^[\s._-]+/, '') : s.name.replace(SUB_EXT, '');
      const parts = rest.split(/[\s._-]+/).filter(Boolean);
      const lang = parts.find(x => langLabel(x)) || '';
      const label = named ? parts.map(x => langLabel(x) || x).join(' ') : rest;
      const type = extOf(s).toLowerCase() === 'ssa' ? 'ass' : extOf(s).toLowerCase();
      return { name: label || 'Default', lang: lang.toLowerCase(), type, url: previewLink(s.link) };
    }).sort((x, y) => (y.lang.startsWith(userLang) - x.lang.startsWith(userLang)) || x.name.localeCompare(y.name));
  }
  // ASS/SSA to WebVTT: keeps the text and timing, drops the styling.
  function assToVtt(text) {
    const time = t => { const [h, m, s] = t.trim().split(':'); return h.padStart(2, '0') + ':' + m + ':' + s.padEnd(6, '0'); };
    return 'WEBVTT\n\n' + text.split('\n').filter(l => /^Dialogue:/.test(l)).map(l => {
      const f = l.slice(9).split(',');
      return { start: time(f[1]), end: time(f[2]), text: f.slice(9).join(',').replace(/\{[^}]*\}/g, '').replace(/\\N/gi, '\n').replace(/\\h/g, ' ').trim() };
    }).filter(c => c.text).sort((a, b) => (a.start < b.start ? -1 : 1)).map(c => `${c.start} --> ${c.end}\n${c.text}\n`).join('\n');
  }
  // WebVTT blob for players that only read VTT (Movi, Plyr, Video.js, native, DPlayer).
  const vttCache = new Map();
  async function toVtt(sub) {
    if (!vttCache.has(sub.url)) {
      vttCache.set(sub.url, fetch(sub.url).then(r => (r.ok ? r.text() : Promise.reject(new Error(r.status)))).then(t => {
        t = t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
        if (sub.type === 'ass') t = assToVtt(t);
        if (sub.type === 'srt') t = 'WEBVTT\n\n' + t.replace(/(\d\d:\d\d:\d\d),(\d{3})/g, '$1.$2');
        return URL.createObjectURL(new Blob([t], { type: 'text/vtt' }));
      }).catch(() => null));
    }
    return vttCache.get(sub.url);
  }
  async function vttTracks(subs) {
    const urls = await Promise.all(subs.map(toVtt));
    return subs.map((s, i) => ({ ...s, vtt: urls[i] })).filter(s => s.vtt);
  }
  const withTimeout = (p, ms, fallback) => Promise.race([p.catch(() => fallback), new Promise(r => setTimeout(() => r(fallback), ms))]);

  const posKey = () => location.pathname + (route.fallback ? '?id=' + route.id : '');
  // Where to start: the time in the link, or where the visitor stopped, in any version of this video.
  const startAt = () => route.t || (PLAYER.remember_position === false ? 0 : resumeAt(watch.group.files, posKey())?.t || 0);
  function keepPosition(t, d) {
    if (PLAYER.remember_position === false || !watch) return;
    const key = posKey();
    const h = headline(watch.group.info, watch.d);
    savePos(key, t, d, { n: h.title, s: h.sub, i: h.image || thumbUrl(watch.file) });
    // One place per film: forget where the other versions were.
    watch.group.files.forEach(f => { const k = f.href && keyOf(f.href); if (k && k !== key && posOf(k)) store.set(POS_KEY, k); });
    // A finished episode puts the next one under "Continue watching".
    const next = watch.groups[groupIndex() + 1];
    if (!posOf(key) && t > 5 && watch.group.info.ep && next?.info.ep && !posOf(keyOf(next.files[0].href))) {
      const n = headline(next.info, watch.d);
      store.set(POS_KEY, keyOf(pickVersion(next.files).href), { t: 0, d: 0, w: Date.now(), n: n.title, s: n.sub, i: n.image || thumbUrl(next.files[0]) }, 100);
    }
  }
  function rememberPosition(video) {
    let last = 0;
    const resume = () => { const t = startAt(); if (t && t < video.duration - 10) video.currentTime = t; };
    if (video.localName === 'movi-player') { /* starts at "startat" by itself */ } else if (video.readyState >= 1) resume(); else video.addEventListener('loadedmetadata', resume, { once: true });
    const save = () => { last = Date.now(); if (video.duration) keepPosition(video.currentTime, video.duration); };
    video.addEventListener('timeupdate', () => { if (!video.paused && Date.now() - last > 4000) save(); });
    video.addEventListener('pause', save);
    video.addEventListener('ended', () => keepPosition(video.duration, video.duration));
    const hidden = () => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', hidden);
    onLeave(() => document.removeEventListener('visibilitychange', hidden));
  }
  // Seeking that works the same in every player other than Movi, which has all of this built in:
  // arrows or J and L for 10 seconds, 0 to 9 for tenths of the video, and double taps on touch screens.
  function smoothSeek(video, sayTime) {
    const root = $('.theater'), stage = $('.stage', root);
    const note = document.createElement('div');
    note.className = 'seek-note';
    note.setAttribute('aria-hidden', 'true');
    root.append(note);
    let total = 0, goal = 0, timer;
    const to = t => { if (isFinite(video.duration)) video.currentTime = Math.min(Math.max(0, t), video.duration - 0.1); };
    // Quick presses add up and are counted from where the last one was heading, not from a seek still under way.
    const jump = s => {
      if (!total || Math.sign(total) !== Math.sign(s)) { total = 0; goal = video.currentTime; }
      total += s; goal = Math.min(Math.max(0, goal + s), video.duration || 0);
      to(goal);
      note.textContent = `${total > 0 ? '+' : '−'}${Math.abs(total)} s`;
      note.className = 'seek-note show ' + (s > 0 ? 'right' : 'left');
      clearTimeout(timer);
      timer = setTimeout(() => { note.classList.remove('show'); total = 0; }, 800);
      sayTime();
    };
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || root.querySelector('.gp [data-i]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.target.closest?.('[role^=menu],[role=slider]')) return;
      const k = e.key.toLowerCase();
      const does = k === 'arrowleft' || k === 'j' ? () => jump(-10) : k === 'arrowright' || k === 'l' ? () => jump(10)
        : /^\d$/.test(k) ? () => to((video.duration * k) / 10) : k === 'home' ? () => to(0) : k === 'end' ? () => to(video.duration) : null;
      if (!does || !video.duration) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      does();
    };
    let tap = { t: 0, side: 0 };
    const onTap = e => {
      const p = e.changedTouches[0], r = stage.getBoundingClientRect(), x = (p.clientX - r.left) / r.width;
      const side = x < 0.35 ? -1 : x > 0.65 ? 1 : 0;
      const again = side && side === tap.side && Date.now() - tap.t < 320 && (p.clientY - r.top) / r.height < 0.82;
      tap = { t: Date.now(), side };
      if (!again) return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      jump(side * 10);
    };
    document.addEventListener('keydown', onKey, true);
    stage.addEventListener('touchend', onTap, { capture: true, passive: false });
    onLeave(() => { clearTimeout(timer); document.removeEventListener('keydown', onKey, true); });
    return jump;
  }

  // Players other than Movi: quality and episode buttons in the bar at the top, and the same panels.
  function plainExtras(video) {
    const root = $('.theater');
    const bar = $('.theater-top');
    const { files } = watch.group;
    const open = f => { history.replaceState(history.state, '', f.href + '&play=1'); lastFile = { key: keyOf(f.href), file: f, t: Date.now() }; render(); };
    const shown = new Map();
    const hide = id => { shown.get(id)?.remove(); shown.delete(id); };
    const extras = playerExtras(video, { show(id, el, place) { hide(id); if (place === 'bottom-end') el.classList.add('gp-float'); root.appendChild(el); shown.set(id, el); }, hide }, i => open(pickVersion(watch.groups[i].files)));
    const jump = smoothSeek(video, extras.sayTime);
    if (files.length > 1) {
      const labels = versionLabels(files);
      const pick = Object.assign(document.createElement('select'), { className: 'theater-quality', title: 'Quality', innerHTML: files.map((f, i) => `<option value="${i}"${f.name === watch.file.name ? ' selected' : ''}>${esc(labels[i])}</option>`).join('') });
      pick.setAttribute('aria-label', 'Quality');
      pick.addEventListener('change', () => {
        const f = files[pick.value];
        localStorage.setItem(QUALITY_KEY, qualityOf(f).height);
        store.set(POS_KEY, posKey()); // continue from here in the other file
        if (video.currentTime > 5) store.set(POS_KEY, keyOf(f.href), { t: Math.floor(video.currentTime), d: Math.floor(video.duration), w: Date.now(), n: watch.group.info.title }, 100);
        video.pause();
        open(f);
      });
      bar.append(pick);
    }
    if (watch.groups.length > 1) {
      const b = Object.assign(document.createElement('button'), { className: 'btn btn-ghost btn-icon', type: 'button', title: 'Episodes and videos (E)', innerHTML: icon('list') });
      b.setAttribute('aria-label', 'Episodes and videos');
      b.addEventListener('click', extras.toggleList);
      bar.append(b);
    }
    video.addEventListener('ended', () => { if (extras.follow()) open(pickVersion(watch.groups[groupIndex() + 1].files)); });
    return jump;
  }

  async function previewVideo(box, file, url, mySeq) {
    const poster = UI.poster || watch.d?.backdrop || thumbUrl(file, true);
    const isHls = /\.m3u8$/i.test(file.name);
    // ArtPlayer steps in where Movi can't play: playlists (Movi recognises them by their URL, which
    // signed links hide) and browsers without WebCodecs.
    let p = PLAYER.player || 'movi';
    if (p === 'movi' && (isHls || !window.VideoDecoder)) p = 'artplayer';
    const type = file.mimeType && file.mimeType.startsWith('video/') && !/matroska|x-msvideo|x-ms-wmv/.test(file.mimeType) ? file.mimeType : 'video/mp4';
    const loadHls = () => loadScript('https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js');
    box.innerHTML = '<div class="spinner"></div>';
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2e90d1';
    const start = v => { const r = v.play(); if (r && r.catch) r.catch(() => { /* the browser wants a click first */ }); };
    const subs = await withTimeout(findSubtitles(file), 4000, []);
    if (mySeq !== seq) return;
    const trackTags = (list, on = 0) => list.map((s, i) => '<track kind="subtitles" label="' + esc(s.name) + '" srclang="' + esc(s.lang || 'und') + '" src="' + esc(s.vtt) + '"' + (i === on ? ' default' : '') + '>').join('');
    const videoTag = (id, tracks) => '<video id="' + id + '" class="video" playsinline controls preload="metadata"' + (poster ? ' poster="' + esc(poster) + '"' : '') + '><source src="' + esc(url) + '" type="' + (isHls ? 'application/x-mpegURL' : esc(type)) + '">' + trackTags(tracks) + '</video>';

    if (p === 'artplayer') {
      box.innerHTML = '<div id="art" class="art-box"></div>';
      try {
        await Promise.all([loadScript('https://cdn.jsdelivr.net/npm/artplayer@' + (PLAYER.artplayer_version || '5.4.0') + '/dist/artplayer.js'), isHls ? loadHls() : null]);
      } catch (_) { box.innerHTML = videoTag('video', []); return; }
      if (mySeq !== seq) return;
      const fileInput = Object.assign(document.createElement('input'), { type: 'file', accept: '.srt,.vtt,.ass,.ssa', hidden: true });
      box.appendChild(fileInput);
      const sizes = [['Small', '18px'], ['Medium', '24px'], ['Large', '32px'], ['Huge', '42px']];
      const settings = [];
      if (subs.length) {
        settings.push({
          name: 'subs', width: 260, html: 'Subtitle', tooltip: subs[0].name, icon: icon('file', 'sm'),
          selector: [{ html: 'Off', off: true }, ...subs.map((s, i) => ({ html: esc(s.name), default: i === 0, url: s.url, type: s.type }))],
          onSelect(item) {
            if (item.off) art.subtitle.show = false;
            else { art.subtitle.switch(item.url, { name: item.html, type: item.type }); art.subtitle.show = true; }
            return item.html;
          },
        });
      }
      settings.push({
        html: 'Subtitle size', tooltip: 'Medium', icon: icon('file', 'sm'),
        selector: sizes.map(([n, px]) => ({ html: n, default: n === 'Medium', px })),
        onSelect(item) { art.subtitle.style({ fontSize: item.px }); return item.html; },
      });
      settings.push({ html: 'Load subtitle from device', icon: icon('download', 'sm'), onClick() { fileInput.click(); return 'Choose…'; } });
      const art = new window.Artplayer({
        container: '#art', url, poster, title: file.name, theme: accent, volume: 0.8,
        type: isHls ? 'm3u8' : '', lang: (navigator.language || 'en').toLowerCase(),
        setting: true, settings, playbackRate: true, aspectRatio: true, flip: true, subtitleOffset: true,
        pip: true, screenshot: true, fullscreen: true, fullscreenWeb: false, miniProgressBar: true, mutex: true,
        hotkey: true, fastForward: true, lock: true, gesture: true, autoOrientation: true, playsInline: true, airplay: true,
        backdrop: true, autoSize: false, autoMini: false,
        moreVideoAttr: { preload: 'metadata' },
        subtitle: subs.length ? { url: subs[0].url, type: subs[0].type, name: subs[0].name, escape: true, encoding: 'utf-8', style: { fontSize: '24px', textShadow: '0 1px 3px #000, 0 0 6px #000' } } : {},
        customType: {
          m3u8(video, src, a) {
            if (window.Hls && window.Hls.isSupported()) {
              if (a.hls) a.hls.destroy();
              const hls = new window.Hls(); hls.loadSource(src); hls.attachMedia(video); a.hls = hls;
              a.on('destroy', () => hls.destroy());
            } else video.src = src;
          },
        },
      });
      fileInput.addEventListener('change', () => {
        const f = fileInput.files[0];
        if (!f) return;
        const t = (f.name.match(SUB_EXT) || [])[1] || 'srt';
        art.subtitle.switch(URL.createObjectURL(f), { name: f.name, type: t.toLowerCase() === 'ssa' ? 'ass' : t.toLowerCase() });
        art.subtitle.show = true;
        art.notice.show = 'Subtitle: ' + f.name;
        fileInput.value = '';
      });
      art.on('ready', () => {
        rememberPosition(art.video);
        const jump = plainExtras(art.video);
        [['back', -10, 'Back 10 seconds'], ['forward', 10, 'Forward 10 seconds']].forEach(([name, s, tooltip], i) => art.controls.add({ name, position: 'left', index: 11 + i, html: `<span${s > 0 ? ' style="display:flex;transform:scaleX(-1)"' : ' style="display:flex"'}>${icon('restart')}</span>`, tooltip, click: () => jump(s) }));
        start(art);
      });
      onLeave(() => art.destroy(false));
      return;
    }

    const tracks = subs.length && p !== 'jwplayer' ? await withTimeout(vttTracks(subs), 5000, []) : [];
    if (mySeq !== seq) return;
    if (p === 'movi') {
      // Reads the file itself (FFmpeg in WebAssembly), so its menus list the audio and subtitle
      // tracks inside MKV/MP4 files, which browsers hide from ordinary players.
      const cdn = 'https://cdn.jsdelivr.net/npm/movi-player@' + (PLAYER.movi_version || '0.4.1') + '/dist/';
      try { await loadScript(cdn + 'element.slim.global.js'); } catch (_) { box.innerHTML = videoTag('video', tracks); return; }
      if (mySeq !== seq) return;
      $('.theater-top')?.remove(); // Movi has its own title and back button, which hide with its controls
      const el = document.createElement('movi-player');
      const attrs = {
        class: 'art-box', controls: '', playsinline: '', preload: 'auto', wasmurl: cdn + 'movi.wasm', fallback: 'native',
        autoplay: '', showtitle: '', titlemode: 'both back', theme: 'dark', themecolor: accent, subtitlepicker: '', thumb: '',
        fastseek: '', doubletap: 'true', smoothwarning: '',
        persist: 'volume muted speed audiolang subtitlelang stablevolume ambient', persistkey: 'gdi',
      };
      for (const [k, val] of Object.entries(attrs)) el.setAttribute(k, val);
      // Start with a subtitle file only when it is in the visitor's language or names none; the menu has the rest.
      const mine = (navigator.language || 'en').slice(0, 2).toLowerCase();
      const linkOf = f => absLink(f.link);
      const dress = () => {
        const h = headline(watch.group.info, watch.d);
        el.setAttribute('title', [h.title, h.sub].filter(Boolean).join(' · '));
        const art = UI.poster || watch.d?.backdrop || thumbUrl(watch.file, true);
        if (art) el.setAttribute('poster', art); else el.removeAttribute('poster');
      };
      const load = (list, next) => {
        const { file: f, group: { files } } = watch;
        dress();
        const at = startAt();
        if (at) el.setAttribute('startat', at); else el.removeAttribute('startat');
        const own = list.findIndex(s => !s.lang || s.lang.startsWith(mine));
        const labels = versionLabels(files);
        // Several versions of one film become the player's quality menu.
        const ladder = files.length < 2 ? '' : files.map((v, i) => {
          const length = (v.videoMediaMetadata?.durationMillis || 0) / 1000 || (watch.d?.runtime || 0) * 60;
          return `<source src="${esc(linkOf(v))}" data-label="${esc(labels[i])}" data-height="${qualityOf(v).height || 1}"${length && v.size ? ` data-bandwidth="${Math.round((v.size * 8) / length)}"` : ''}${v.name === f.name ? ' data-default' : ''}>`;
        }).join('');
        const ring = '<span slot="spinner" class="spinner"></span>'; // Movi's own loading mark looks like a play button
        if (!next) {
          el.innerHTML = ring + ladder + trackTags(list, own);
          if (!ladder) el.src = linkOf(f);
          return;
        }
        // Once running, Movi reads new subtitle files only from here, not from <track> tags.
        el.innerHTML = ring + ladder;
        el.source({ video: { src: linkOf(f) }, subtitles: list.map(s => ({ src: s.vtt, lang: s.lang || 'und', label: s.name, format: 'vtt' })) });
        if (own >= 0) el.addEventListener('loadeddata', () => el.selectSubtitleLang(list[own].lang || 'und'), { once: true });
      };
      load(tracks);
      rememberPosition(el);
      box.replaceChildren(el);
      el.addEventListener('back', e => { e.preventDefault(); leaveTheater(); });
      onLeave(() => { el.pause(); el.remove(); });
      el.setShortcut('loop', 'o');
      el.setShortcut('seekback', ['arrowleft', 'j']);
      el.setShortcut('seekforward', ['arrowright', 'l']);

      const extras = playerExtras(el, {
        show: (id, content, placement, interactive = true) => el.showOverlay({ id, content, placement, interactive }),
        hide: id => el.hideOverlay(id),
        chapters: () => el.player?.getChapters?.() || [],
      }, i => el.playItem(i));
      const { groups } = watch;
      if (groups.length > 1) el.addControl({ id: 'episodes', label: watch.all ? 'Playing all' : watch.group.info.ep ? 'Episodes' : 'In this folder', icon: icon('list'), placement: ['bar', 'menu'], before: ['settings', 'fullscreen'], shortcutHint: 'E', onSelect: extras.toggleList });
      el.addControl({ id: 'copy-time', label: 'Copy link at this time', icon: icon('link'), placement: ['menu'], onSelect: () => { copyText(location.origin + detailUrl() + '&play=1&t=' + Math.floor(el.currentTime)); el.showOsd('Link copied'); } });
      // Sleep timer: fades out and pauses.
      let sleep;
      const naps = [['off', 'Off'], ['15', '15 minutes'], ['30', '30 minutes'], ['45', '45 minutes'], ['60', '1 hour'], ['end', 'End of this video']];
      let stopAtEnd = false;
      el.addControl({
        id: 'sleep', label: 'Sleep timer', icon: icon('moon'), placement: ['menu'], value: 'off', items: naps.map(([id, label]) => ({ id, label })),
        onPick(id) {
          clearTimeout(sleep);
          stopAtEnd = id === 'end';
          el.updateControl('sleep', { value: id });
          if (+id) sleep = setTimeout(() => { el.pause(); el.updateControl('sleep', { value: 'off' }); el.showOsd('Sleep timer: paused'); }, id * 60000);
          el.showOsd(id === 'off' ? 'Sleep timer off' : 'Sleep timer: ' + naps.find(n => n[0] === id)[1]);
        },
      });
      onLeave(() => clearTimeout(sleep));
      // Remember a quality picked in the menu, for the next video.
      el.addEventListener('qualitychange', () => {
        const src = el.currentSrc || el.src;
        const f = watch?.group.files.find(v => linkOf(v) === src);
        if (!f || f === watch.file) return; // also fires when a video opens
        watch.file = f;
        if (watch.group.files.length > 1) localStorage.setItem(QUALITY_KEY, qualityOf(f).height);
      });
      lookup(watch.group.info, watch.group.info.season).then(() => { if (mySeq === seq && watch) dress(); });

      // Previous and Next walk the videos in this folder without leaving fullscreen. Episodes follow on by themselves.
      if (groups.length < 2) return;
      const place = groupIndex();
      if (watch.all || watch.group.info.ep) el.setAttribute('autoadvance', '4');
      el.playlist = groups.map(g => ({ title: [g.info.title, g.info.label].filter(Boolean).join(' · '), poster: thumbUrl(g.files[0]) || undefined }));
      el.playlistIndex = place;
      el.addEventListener('itemchange', async e => {
        e.preventDefault();
        const group = groups[e.detail.index];
        if (!group || group === watch.group) return;
        if (stopAtEnd && el.ended) { stopAtEnd = false; el.updateControl('sleep', { value: 'off' }); el.playlistIndex = groupIndex(); return; }
        if (!el.ended) keepPosition(el.currentTime, el.duration);
        el.pause();
        extras.reset();
        const f = pickVersion(group.files);
        history.replaceState(history.state, '', f.href + '&play=1');
        route = parseRoute();
        watch = { ...watch, file: f, group, d: known(group.info, group.info.season) };
        lastFile = { key: location.pathname, file: f, t: Date.now() };
        setTitle(f.name);
        const [more, d] = await Promise.all([withTimeout(findSubtitles(f).then(vttTracks), 5000, []), withTimeout(lookup(group.info, group.info.season), 1500, null)]);
        if (mySeq !== seq || watch.group !== group) return;
        watch.d = d;
        load(more, true);
        el.playlistIndex = e.detail.index; // a new source drops the place in the list
        start(el); // clears the pause above, which would otherwise hold this one back too
      });
    } else if (p === 'videojs') {
      box.innerHTML = '<video id="vjs" class="video-js vjs-big-play-centered" controls preload="metadata"' + (poster ? ' poster="' + esc(poster) + '"' : '') + '><source src="' + esc(url) + '" type="' + (isHls ? 'application/x-mpegURL' : esc(type)) + '">' + trackTags(tracks) + '</video>';
      loadCss('https://vjs.zencdn.net/' + PLAYER.videojs_version + '/video-js.css');
      loadScript('https://vjs.zencdn.net/' + PLAYER.videojs_version + '/video.min.js').then(() => {
        const v = window.videojs('vjs', { playbackRates: [0.5, 0.75, 1, 1.25, 1.5, 2], controlBar: { pictureInPictureToggle: true, skipButtons: { backward: 10, forward: 10 } } });
        onLeave(() => v.dispose());
        v.ready(() => { const el = v.tech(true).el(); rememberPosition(el); plainExtras(el); start(el); });
      });
    } else if (p === 'dplayer') {
      box.innerHTML = '<div id="dplayer"></div>';
      loadCss('https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.css');
      (isHls ? loadHls() : Promise.resolve()).then(() => loadScript('https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.js')).then(() => {
        const dp = new window.DPlayer({ container: $('#dplayer'), screenshot: true, hotkey: true, playbackSpeed: [0.5, 0.75, 1, 1.25, 1.5, 2], theme: accent,
          video: { url, pic: poster, type: isHls ? 'hls' : 'auto' }, subtitle: tracks[0] ? { url: tracks[0].vtt, type: 'webvtt', fontSize: '24px' } : undefined });
        onLeave(() => dp.destroy());
        rememberPosition(dp.video);
        plainExtras(dp.video);
        start(dp);
      });
    } else if (p === 'jwplayer') {
      box.innerHTML = '<div id="jw"></div>';
      loadScript('https://ssl.p.jwpcdn.com/player/v/' + PLAYER.jwplayer_version + '/jwplayer.js')
        .then(() => window.jwplayer('jw').setup({ file: url, type: isHls ? 'hls' : 'mp4', image: poster, width: '100%', height: '100%', autostart: true, title: file.name, playbackRateControls: true,
          tracks: subs.filter(s => s.type !== 'ass').map((s, i) => ({ file: s.url, label: s.name, kind: 'captions', default: i === 0 })) }));
    } else if (p === 'native') {
      box.innerHTML = videoTag('video', tracks);
      rememberPosition($('#video'));
      plainExtras($('#video'));
      start($('#video'));
    } else {
      box.innerHTML = videoTag('plyr', tracks);
      rememberPosition($('#plyr'));
      plainExtras($('#plyr'));
      start($('#plyr'));
      loadCss('https://cdn.plyr.io/' + PLAYER.plyr_io_version + '/plyr.css');
      loadScript('https://cdn.plyr.io/' + PLAYER.plyr_io_version + '/plyr.polyfilled.js')
        .then(() => { if (mySeq === seq) onLeave((pl => () => pl.destroy())(new window.Plyr('#plyr', {
          keyboard: { focused: true, global: true }, settings: ['captions', 'quality', 'speed', 'loop'],
          controls: ['play-large', 'rewind', 'play', 'fast-forward', 'progress', 'current-time', 'duration', 'mute', 'volume', 'captions', 'settings', 'pip', 'airplay', 'fullscreen'],
          captions: { active: tracks.length > 0, update: true, language: 'auto' }, speed: { selected: 1, options: [0.5, 0.75, 1, 1.25, 1.5, 2] },
        }))); })
        .catch(() => { /* native controls remain */ });
    }
  }

  async function previewAudio(box, file, url, mySeq) {
    const cover = UI.audioposter ? `<img src="${esc(UI.audioposter)}" alt="">` : icon('audio');
    const button = (id, ic, label, extra = '') => `<button class="btn btn-ghost btn-icon ${extra}" type="button" id="${id}" title="${label}" aria-label="${label}">${icon(ic)}</button>`;
    box.innerHTML = `<div class="audio">
  <div class="audio-cover">${cover}</div>
  <div class="audio-main">
    <div class="audio-name" id="audio-name"></div>
    <input class="range" id="audio-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Position">
    <div class="audio-time"><span id="audio-now">0:00</span><span id="audio-len">0:00</span></div>
    <div class="audio-btns">
      <span class="audio-keys">${button('audio-prev', 'prev', 'Previous')}${button('audio-back', 'restart', 'Back 10 seconds')}${button('audio-play', 'play', 'Play', 'big')}${button('audio-fwd', 'restart', 'Forward 10 seconds', 'flip')}${button('audio-next', 'next', 'Next')}</span>
      <span class="audio-more"><select id="audio-speed" class="pill" aria-label="Speed" title="Speed">${[0.5, 0.75, 1, 1.25, 1.5, 2].map(x => `<option value="${x}"${x === 1 ? ' selected' : ''}>${x}×</option>`).join('')}</select>${icon('volume')}<input class="range" id="audio-vol" type="range" min="0" max="1" step="0.02" value="1" aria-label="Volume"></span>
    </div>
    <p class="film-note" id="audio-error" hidden>This browser can't play this file. Download it to listen.</p>
    <audio id="audio" preload="metadata" src="${esc(url)}"></audio>
  </div>
</div><ol class="playlist" id="playlist" hidden></ol>`;
    const audio = $('#audio'), seek = $('#audio-seek'), vol = $('#audio-vol');
    const nameOf = f => f.name.replace(/\.[^.]+$/, '');
    let tracks = [file], cur = 0, dragging = false;
    const fill = el => el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min)) * 100 + '%');
    const label = () => {
      $('#audio-name').textContent = nameOf(tracks[cur]);
      $('#audio-prev').disabled = !tracks[cur - 1];
      $('#audio-next').disabled = !tracks[cur + 1];
      if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: nameOf(tracks[cur]), album: segsHere().pop() || '' });
    };
    const paint = () => {
      $('#playlist').innerHTML = tracks.map((t, i) => `<li><button type="button" data-i="${i}"${i === cur ? ' aria-current="true"' : ''}>${icon(i === cur ? 'play' : 'audio', 'sm')}<span>${esc(nameOf(t))}</span><span class="muted">${esc(formatSize(t.size))}</span></button></li>`).join('');
    };
    const play = i => {
      if (!tracks[i]) return;
      cur = i;
      audio.src = absLink(tracks[i].link);
      audio.playbackRate = +$('#audio-speed').value;
      $('#audio-error').hidden = true;
      history.replaceState(history.state, '', tracks[i].href);
      setTitle(tracks[i].name);
      $('.viewer-head').innerHTML = viewerHead(tracks[i]);
      $('.crumbs').outerHTML = fileCrumbs();
      audio.play().catch(() => {});
      label(); paint();
    };
    const toggle = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());
    const jump = s => { audio.currentTime = Math.min(Math.max(0, audio.currentTime + s), audio.duration || 0); };
    const time = () => {
      const t = audio.currentTime, d = isFinite(audio.duration) ? audio.duration : 0;
      if (!dragging) { seek.value = d ? (t / d) * 1000 : 0; fill(seek); $('#audio-now').textContent = clock(t); }
      $('#audio-len').textContent = clock(d);
      seek.setAttribute('aria-valuetext', `${clock(t)} of ${clock(d)}`);
    };
    const state = () => { const b = $('#audio-play'); b.innerHTML = icon(audio.paused ? 'play' : 'pause'); b.title = audio.paused ? 'Play' : 'Pause'; b.setAttribute('aria-label', b.title); };
    ['timeupdate', 'loadedmetadata', 'durationchange'].forEach(n => audio.addEventListener(n, () => { if (audio.isConnected) time(); }));
    ['play', 'pause'].forEach(n => audio.addEventListener(n, () => { if (audio.isConnected) state(); }));
    audio.addEventListener('ended', () => play(cur + 1));
    audio.addEventListener('error', () => { if (audio.isConnected && audio.getAttribute('src')) $('#audio-error').hidden = false; });
    seek.addEventListener('input', () => { dragging = true; fill(seek); $('#audio-now').textContent = clock((seek.value / 1000) * (audio.duration || 0)); });
    seek.addEventListener('change', () => { dragging = false; if (audio.duration) audio.currentTime = (seek.value / 1000) * audio.duration; });
    vol.value = localStorage.getItem('gdi-volume') ?? 1;
    audio.volume = vol.value; fill(vol); fill(seek);
    vol.addEventListener('input', () => { audio.volume = vol.value; fill(vol); localStorage.setItem('gdi-volume', vol.value); });
    $('#audio-speed').addEventListener('change', e => { audio.playbackRate = +e.target.value; });
    $('#audio-play').addEventListener('click', toggle);
    $('#audio-prev').addEventListener('click', () => play(cur - 1));
    $('#audio-next').addEventListener('click', () => play(cur + 1));
    $('#audio-back').addEventListener('click', () => jump(-10));
    $('#audio-fwd').addEventListener('click', () => jump(10));
    const onKey = e => {
      if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      const does = { ' ': toggle, k: toggle, ArrowLeft: () => jump(-10), ArrowRight: () => jump(10) }[e.key];
      if (does) { e.preventDefault(); does(); }
    };
    document.addEventListener('keydown', onKey);
    const media = { play: toggle, pause: toggle, previoustrack: () => play(cur - 1), nexttrack: () => play(cur + 1), seekbackward: () => jump(-10), seekforward: () => jump(10) };
    const session = on => { if ('mediaSession' in navigator) for (const [k, fn] of Object.entries(media)) try { navigator.mediaSession.setActionHandler(k, on ? fn : null); } catch (_) { /* not supported here */ } };
    session(true);
    onLeave(() => { document.removeEventListener('keydown', onKey); session(false); audio.pause(); audio.removeAttribute('src'); });
    label();
    const mine = queued('audio');
    if (mine && queue.start) { queue.start = false; audio.play().catch(() => {}); }
    const list = mine || await siblings('audio').catch(() => []);
    if (mySeq !== seq || list.length < 2) return;
    tracks = list;
    cur = Math.max(0, tracks.findIndex(t => (mine ? keyOf(t.href) === keyOf(location.pathname + location.search) : t.name === file.name)));
    label(); paint();
    $('#playlist').hidden = false;
    $('#playlist').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) play(+b.dataset.i); });
  }

  async function previewImage(box, file, url, mySeq) {
    box.classList.add('media');
    box.innerHTML = `<figure class="image-view">
  <button class="nav-btn prev" hidden title="Previous (←)">${icon('left')}</button>
  <img id="img" src="${esc(url)}&inline=true" alt="${esc(file.name)}">
  <button class="nav-btn next" hidden title="Next (→)">${icon('right')}</button>
</figure>`;
    $('#img').addEventListener('click', e => e.target.classList.toggle('zoom'));
    let imgs = [];
    try { imgs = await siblings('image'); } catch (_) { return; }
    if (mySeq !== seq || imgs.length < 2) return;
    const i = imgs.findIndex(f => f.name === file.name);
    const prev = imgs[i - 1], next = imgs[i + 1];
    if (prev) { const b = $('.nav-btn.prev'); b.hidden = false; b.onclick = () => navigate(prev.href, true); }
    if (next) { const b = $('.nav-btn.next'); b.hidden = false; b.onclick = () => navigate(next.href, true); }
    const onKey = e => {
      if (mySeq !== seq) return document.removeEventListener('keydown', onKey);
      if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowLeft' && prev) navigate(prev.href, true);
      if (e.key === 'ArrowRight' && next) navigate(next.href, true);
    };
    document.addEventListener('keydown', onKey);
    [prev, next].forEach(f => { if (f) new Image().src = absLink(f.link) + '&inline=true'; });
  }

  function previewPdf(box, file, url) {
    box.classList.add('media');
    box.innerHTML = `<iframe class="pdf" src="${esc(url)}&inline=true" title="${esc(file.name)}"></iframe>`;
  }

  async function previewText(box, file, url, mySeq) {
    const size = +file.size || 0;
    if (size > 2 * 1024 * 1024) { box.innerHTML = emptyState('code', 'File too large to preview', 'Files over 2 MB must be downloaded.'); return; }
    box.innerHTML = '<div class="spinner"></div>';
    try {
      const r = await fetch(previewLink(file.link));
      if (!r.ok) throw new Error('Could not load the file (' + r.status + ')');
      const text = await r.text();
      if (mySeq !== seq) return;
      const ext = extOf(file);
      if (ext === 'md' || ext === 'markdown') {
        box.innerHTML = '<div class="markdown" id="md"></div>';
        await renderMarkdownInto($('#md'), text);
      } else {
        const lines = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
        box.innerHTML = `<pre class="code"><code>${lines.map(l => `<span class="ln">${esc(l) || ' '}</span>`).join('')}</code></pre>`;
      }
    } catch (err) {
      if (mySeq === seq) box.innerHTML = errorState(err);
    }
  }

  // ---------------------------------------------------------------------------
  // Debug panel (uiConfig.debug_mode)
  // ---------------------------------------------------------------------------
  const Debug = {
    entries: [],
    mount() {
      const panel = document.createElement('details');
      panel.className = 'debug';
      panel.innerHTML = `<summary>${icon('bug', 'sm')}Debug <span class="badge" id="dbg-n">0</span></summary><div id="dbg-log"></div>`;
      document.body.appendChild(panel);
      const orig = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const u = typeof input === 'string' ? input : input.url;
        const t0 = performance.now();
        try {
          const res = await orig(input, init);
          Debug.add(res.ok ? 'ok' : 'err', `${(init?.method || 'GET')} ${u} → ${res.status} (${Math.round(performance.now() - t0)} ms)`);
          return res;
        } catch (e) { Debug.add('err', `${u} failed: ${e.message}`); throw e; }
      };
      window.addEventListener('error', e => Debug.add('err', e.message));
      window.addEventListener('unhandledrejection', e => Debug.add('err', String(e.reason)));
    },
    add(type, msg) {
      this.entries.push(`<div class="dbg ${type}"><time>${new Date().toLocaleTimeString()}</time>${esc(msg)}</div>`);
      const log = $('#dbg-log');
      if (log) { log.innerHTML = this.entries.slice(-200).join(''); log.scrollTop = log.scrollHeight; }
      const n = $('#dbg-n');
      if (n) n.textContent = this.entries.length;
    },
  };

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  const app = document.getElementById('app');

  // Teardown callbacks for the current page (players etc.), run before the next page renders.
  const cleanups = [];
  function onLeave(fn) { cleanups.push(fn); }

  function render() {
    seq++;
    while (cleanups.length) { try { cleanups.pop()(); } catch (_) { /* ignore */ } }
    route = parseRoute();
    if (route.page !== 'file' || (queue?.kind === 'video' && !route.play)) queue = null;
    tiles = [];
    near.disconnect();
    rowWidth.disconnect();
    clearSelection();
    setProgress(false);
    updateChrome();
    const pages = { home: pageHome, list: pageList, search: pageSearch, file: pageFile };
    try { (pages[route.page] || pageHome)(); } catch (err) { content().innerHTML = errorState(err); }
  }

  function boot() {
    renderChrome();
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
