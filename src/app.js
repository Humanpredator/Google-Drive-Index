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
  function toast(msg, type = 'ok') {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.innerHTML = icon(type === 'error' ? 'alert' : 'check') + `<span>${esc(msg)}</span>`;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 250); }, 2600);
  }

  // ---------------------------------------------------------------------------
  // Theme & preferences
  // ---------------------------------------------------------------------------
  const pref = {
    get theme() { return localStorage.getItem('gdi-theme') || 'auto'; },
    set theme(v) { localStorage.setItem('gdi-theme', v); },
    get view() { return localStorage.getItem('gdi-view') || (UI.default_view === 'grid' ? 'grid' : 'list'); },
    set view(v) { localStorage.setItem('gdi-view', v); },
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
    if (p === '/fallback') return { page: sp.has('a') ? 'file' : 'list', fallback: true, id: sp.get('id') || '', drive: 0, play: sp.has('play') };
    let m = p.match(/^\/(\d+):search$/);
    if (m) return { page: 'search', drive: +m[1], q: sp.get('q') || '' };
    m = p.match(/^\/(\d+):(\/.*)$/);
    if (m) return { page: m[2].endsWith('/') ? 'list' : 'file', drive: +m[1], path: m[2], play: sp.has('play') };
    return { page: 'home', drive: 0 };
  }

  let seq = 0; // increases on every navigation; async work checks it to avoid rendering stale pages
  let route = parseRoute();

  function navigate(url, replace = false) {
    if (url === location.pathname + location.search && !replace) return;
    // Only a video's own page links to its player, so closing the player can go back to that page.
    history[replace ? 'replaceState' : 'pushState']({ y: 0, film: !replace && /[?&]play=/.test(url) }, '', url);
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
  <button class="btn btn-sm" id="sel-copy">${icon('copy')}Copy links</button>
  <button class="btn btn-sm btn-ghost btn-icon" id="sel-clear" title="Clear selection">${icon('x')}</button>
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
      if (trigger) { e.preventDefault(); trigger.parentElement.classList.toggle('open'); }
    });

    document.addEventListener('keydown', e => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
      if (e.key === '/' && !typing) { e.preventDefault(); $('#search-input').focus(); }
      if (e.key === 'Escape') { $$('.menu.open').forEach(m => m.classList.remove('open')); if (typing) document.activeElement.blur(); clearSelection(); }
    });

    $('#sel-copy').addEventListener('click', () => {
      const links = Array.from(selection.values());
      if (links.length) copyText(links.join('\n'), plural(links.length, 'link') + ' copied');
    });
    $('#sel-clear').addEventListener('click', clearSelection);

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
  // Selection (copy many links)
  // ---------------------------------------------------------------------------
  const selection = new Map(); // key -> absolute link
  function updateSelbar() {
    const bar = $('#selbar');
    if (!bar) return;
    bar.hidden = selection.size === 0;
    $('#sel-count').textContent = plural(selection.size, 'file') + ' selected';
    const all = $('#select-all');
    if (all) {
      const boxes = $$('.row-check');
      all.checked = boxes.length > 0 && boxes.every(b => b.checked);
      all.indeterminate = !all.checked && boxes.some(b => b.checked);
    }
  }
  function clearSelection() {
    selection.clear();
    $$('.row-check').forEach(b => { b.checked = false; b.closest('.item')?.classList.remove('selected'); });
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
</div>`;
  }

  // ---- Listing (folders, search results, fallback folders) ----
  function listingShell(head) {
    const view = pref.view;
    const sort = pref.sort;
    return `
${head}
<div id="head-md" class="markdown card" hidden></div>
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
      <button class="btn btn-ghost btn-icon${view === 'list' ? ' active' : ''}" data-view="list" title="List view">${icon('list')}</button>
      <button class="btn btn-ghost btn-icon${view === 'grid' ? ' active' : ''}" data-view="grid" title="Grid view">${icon('grid')}</button>
    </div>
  </div>
</div>
<div class="card listing ${view}" id="listing">
  ${view === 'list' ? `<div class="list-head">
    ${UI.allow_selecting_files ? '<input type="checkbox" id="select-all" class="check" aria-label="Select all">' : '<span></span>'}
    <span>Name</span><span class="col-size">${UI.display_size ? 'Size' : ''}</span><span class="col-date">${UI.display_time ? 'Modified' : ''}</span><span></span>
  </div>` : ''}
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
   */
  function runListing(opts) {
    const mySeq = seq;
    const state = opts.cached || { items: [], next: null, index: 0, done: false };
    let loading = false;
    let filter = '';

    const itemsEl = $('#items');
    const listingEl = $('#listing');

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

    function itemHtml(f, idx) {
      const isFolder = f.mimeType === FOLDER;
      const href = opts.hrefFor(f);
      const link = f.link ? absLink(f.link) : '';
      const gd = GDOC[f.mimeType];
      const selectable = UI.allow_selecting_files && !isFolder && link;
      const checked = selectable && selection.has(link);
      const size = !isFolder && UI.display_size ? formatSize(f.size) : '';
      const date = UI.display_time ? formatDate(f.modifiedTime) : '';
      const acts = isFolder ? '' : `
        <button class="btn btn-ghost btn-icon act" data-act="copy" title="Copy link">${icon('link')}</button>
        ${UI.display_download ? (gd
          ? `<a class="btn btn-ghost btn-icon act" href="${esc(link)}&fmt=${gd.formats[0]}" title="Export as ${gd.formats[0].toUpperCase()}" download>${icon('download')}</a>`
          : `<a class="btn btn-ghost btn-icon act" href="${esc(link)}" title="Download" download>${icon('download')}</a>`) : ''}`;
      const nameAttrs = href ? `href="${esc(href)}"` : `href="#" data-open="1"`;
      const check = selectable ? `<input type="checkbox" class="check row-check" data-link="${esc(link)}"${checked ? ' checked' : ''} aria-label="Select ${esc(f.name)}">` : '<span class="check-gap"></span>';

      if (pref.view === 'grid') {
        const kind = kindOf(f);
        const thumb = f.hasThumbnail && f.link && (kind === 'image' || kind === 'video')
          ? `<img loading="lazy" decoding="async" src="${esc(localLink(f.link))}&thumb=1" alt="" onerror="this.remove()">` : '';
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
  <a class="row-name" ${nameAttrs} title="${esc(f.name)}">${iconFor(f)}<span>${esc(f.name)}</span></a>
  <span class="col-size muted">${esc(size)}</span>
  <span class="col-date muted">${esc(date)}</span>
  <span class="row-acts">${acts}</span>
</div>`;
    }

    let view = [];
    function draw() {
      if (mySeq !== seq) return;
      view = sorted();
      if (!state.items.length && state.done) {
        itemsEl.innerHTML = opts.emptyHtml || emptyState('folder', 'This folder is empty');
      } else if (!view.length && filter) {
        itemsEl.innerHTML = emptyState('search', 'No matches', `Nothing here matches “${filter}”.`);
      } else {
        itemsEl.innerHTML = view.map(itemHtml).join('') + (!state.done ? skeletonRows(2) : '');
      }
      const folders = state.items.filter(f => f.mimeType === FOLDER).length;
      const files = state.items.length - folders;
      const bytes = state.items.reduce((s, f) => s + (+f.size || 0), 0);
      const parts = [];
      if (folders) parts.push(plural(folders, 'folder'));
      if (files) parts.push(plural(files, 'file'));
      if (UI.display_size && bytes) parts.push(formatSize(bytes));
      $('#count').textContent = parts.join(' · ') + (state.done ? '' : ' …');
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

    $('#filter').addEventListener('input', e => { filter = e.target.value.trim().toLowerCase(); draw(); });
    $('#sort').addEventListener('change', e => { const [by, dir] = e.target.value.split(':'); pref.sort = { by, dir: +dir }; draw(); });
    $$('[data-view]').forEach(b => b.addEventListener('click', () => {
      if (pref.view === b.dataset.view) return;
      pref.view = b.dataset.view;
      $$('[data-view]').forEach(x => x.classList.toggle('active', x === b));
      listingEl.classList.toggle('grid', pref.view === 'grid');
      listingEl.classList.toggle('list', pref.view === 'list');
      const head = $('.list-head', listingEl);
      if (head) head.hidden = pref.view === 'grid';
      else if (pref.view === 'list') { render(); return; }
      draw();
    }));

    listingEl.addEventListener('change', e => {
      if (e.target.id === 'select-all') {
        $$('.row-check', listingEl).forEach(b => {
          b.checked = e.target.checked;
          b.closest('.item').classList.toggle('selected', b.checked);
          if (b.checked) selection.set(b.dataset.link, b.dataset.link); else selection.delete(b.dataset.link);
        });
        updateSelbar();
      } else if (e.target.classList.contains('row-check')) {
        const b = e.target;
        b.closest('.item').classList.toggle('selected', b.checked);
        if (b.checked) selection.set(b.dataset.link, b.dataset.link); else selection.delete(b.dataset.link);
        updateSelbar();
      }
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
    runListing({
      fetchPage: (token, index) => post(base, { page_token: token, page_index: index, password: savedPassword(base) }),
      hrefFor: f => base + encodeURIComponent(f.name) + (f.mimeType === FOLDER ? '/' : '?a=view'),
      cacheKey: 'p:' + base,
      cached: fresh('p:' + base),
      onDone: showFolderMarkdown,
      onPassword: lock => askPassword($('#items'), pwKey(`/${r.drive}:${lock || r.path}`)),
    });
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
      hrefFor: () => null,
      onOpen: openSearchResult,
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
  // "Show.Name.S01E02.The.Return.1080p.WEB-DL.mkv" -> title, year, episode and quality tags.
  const TAGS = /\b(2160p|1440p|1080p|720p|480p|4K|UHD|HDR10\+?|HDR|Dolby[ .]?Vision|DV|10bit|x26[45]|H\.?26[45]|HEVC|AVC|AV1|Blu-?Ray|BDRip|BRRip|REMUX|WEB[-. ]?DL|WEB[-. ]?Rip|HDTV|HDRip|DVDRip|DDP?\+?[. ]?[257]\.[01]|DTS(?:-HD)?|TrueHD|Atmos|AAC(?:[. ]?[257]\.[01])?|FLAC)(?![a-z0-9])/gi;
  function filmInfo(name) {
    let s = name.replace(/\.[a-z0-9]{2,5}$/i, '');
    for (let i = 0; i < 2; i++) s = s.replace(/^\s*(?:\[[^\]]*\]|@\S+|www\.\S+)\s*[-–_]*\s*/i, '') || s;
    const tidy = t => (/\s/.test(t.trim()) ? t.replace(/_/g, ' ') : t.replace(/[._]+/g, ' ')).replace(/\s+/g, ' ').replace(/^[\s.–-]+|[\s.([{–-]+$/g, '');
    const found = [...s.matchAll(TAGS)];
    const tags = [...new Map(found.map(m => [m[0].toLowerCase(), m[0].replace(/^(DDP?\+?|AAC)[. ]/i, '$1 ')])).values()].slice(0, 5);
    let end = found.length ? found[0].index : s.length;
    const ep = s.match(/(?:^|[^a-z0-9])S(\d{1,2})[. _]?E(\d{1,3})(?!\d)/i);
    const years = [...s.slice(0, end).matchAll(/(?<![\dp])(?:19|20)\d{2}(?![\dp])/g)].filter(m => m.index > 0);
    const year = years.length ? years[years.length - 1] : null;
    let sub = '';
    if (ep) {
      const after = ep.index + ep[0].length;
      sub = end > after ? tidy(s.slice(after, end)) : '';
      end = Math.min(end, ep.index);
    }
    if (year) end = Math.min(end, year.index);
    return { title: tidy(s.slice(0, end)) || tidy(s) || name, year: year ? year[0] : '', episode: ep ? `Season ${+ep[1]}, episode ${+ep[2]}` : '', sub, tags };
  }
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
    setTitle(name || 'File');
    content().innerHTML = `${r.fallback ? crumbs([{ label: 'Home', href: '/', icon: 'home' }, { label: 'File' }]) : pathCrumbs(r.drive, r.path, true)}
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
  function showFile(file, mySeq) {
    const video = kindOf(file) === 'video';
    if (video && route.play && !UI.disable_player) return openTheater(file, mySeq);
    if (video) return pageFilm(file, mySeq);
    if (!$('.viewer')) content().innerHTML = '<section class="viewer"></section>';
    renderViewer(file, mySeq);
  }

  const OPEN_IN = [
    ['VLC', u => `vlc://${u}`], ['PotPlayer', u => `potplayer://${u}`], ['IINA', u => `iina://weblink?url=${encodeURIComponent(u)}`],
    ['nPlayer', u => `nplayer-${u}`], ['MX Player', (u, n) => `intent:${u}#Intent;package=com.mxtech.videoplayer.ad;S.title=${encodeURIComponent(n)};end`],
    ['MX Player Pro', (u, n) => `intent:${u}#Intent;package=com.mxtech.videoplayer.pro;S.title=${encodeURIComponent(n)};end`],
    ['mpv (Android)', u => `intent://${u.replace(/^https?:\/\//, '')}#Intent;type=video/any;package=is.xyz.mpv;scheme=https;end;`],
    ['mpv', u => `mpv://${btoa(u)}`],
    ['1DM', (u, n) => `intent:${u}#Intent;component=idm.internet.download.manager/idm.internet.download.manager.Downloader;S.title=${encodeURIComponent(n)};end`],
  ];

  const openInMenu = (file, url, right) => `<div class="menu"><button class="btn" data-menu>${icon('external')}Open in${icon('down', 'sm')}</button>
          <div class="menu-pop${right ? ' right' : ''}">${OPEN_IN.map(([label, fn]) => `<a class="menu-item" href="${esc(fn(url, file.name))}" data-native>${esc(label)}</a>`).join('')}</div></div>`;
  const detailUrl = () => location.pathname + (route.fallback ? `?id=${encodeURIComponent(route.id)}&a=view` : '?a=view');

  // ---- Video page: poster, facts and actions. Play opens the full-window player. ----
  function pageFilm(file, mySeq) {
    const url = absLink(file.link);
    const info = filmInfo(file.name);
    const canPlay = !UI.disable_player;
    const at = canPlay && PLAYER.remember_position !== false ? savedPos(posKey()) : 0;
    const art = UI.poster || thumbUrl(file, true);
    const playUrl = esc(detailUrl() + '&play=1');
    const inner = `${icon('video')}${art ? `<img src="${esc(art)}" alt="" onerror="this.remove()">` : ''}`;
    const facts = [info.year, info.episode, extOf(file).toUpperCase(), UI.display_size ? formatSize(file.size) : '', UI.display_time ? formatDate(file.modifiedTime) : ''].filter(Boolean);
    const plain = (PLAYER.player || 'movi') !== 'movi' && /^(mkv|avi|wmv|flv|rmvb?|asf)$/.test(extOf(file));
    content().innerHTML = `<div class="film">
  ${art ? `<div class="film-backdrop"><img src="${esc(art)}" alt="" onerror="this.parentElement.remove()"></div>` : ''}
  ${route.fallback ? crumbs([{ label: 'Home', href: '/', icon: 'home' }, { label: info.title }]) : pathCrumbs(route.drive, route.path, true)}
  <section class="film-main">
    ${canPlay ? `<a class="film-poster" href="${playUrl}" aria-label="Play">${inner}<span class="film-play">${icon('play')}</span></a>` : `<div class="film-poster">${inner}</div>`}
    <div>
      <h1>${esc(info.title)}</h1>
      ${info.sub ? `<p class="film-sub">${esc(info.sub)}</p>` : ''}
      <p class="film-facts">${facts.map(f => `<span>${esc(f)}</span>`).join('')}${info.tags.map(t => `<b>${esc(t)}</b>`).join('')}</p>
      <div class="film-actions">
        ${canPlay ? `<a class="btn btn-primary play" href="${playUrl}">${icon('play')}${at ? 'Resume from ' + clock(at) : 'Play'}</a>` : ''}
        ${at ? `<button class="btn" id="restart">${icon('restart')}Start over</button>` : ''}
        ${UI.disable_video_download ? '' : `<a class="btn" href="${esc(url)}" download>${icon('download')}Download</a>
        <button class="btn" id="copy-link">${icon('link')}Copy link</button>
        ${openInMenu(file, url)}`}
      </div>
      <p class="film-file">${esc(file.name)}</p>
      <p class="film-note" id="film-subs" hidden></p>
      ${plain ? `<p class="film-note">Browsers can't play every ${esc(extOf(file).toUpperCase())} file. If it doesn't play, use “Open in”.</p>` : ''}
    </div>
  </section>
  <section class="film-more" id="film-more" hidden></section>
</div>`;
    $('#copy-link')?.addEventListener('click', () => copyText(url));
    $('#restart')?.addEventListener('click', () => { savePos(posKey(), 0, 0); navigate(detailUrl() + '&play=1'); });
    findSubtitles(file).then(subs => {
      if (mySeq !== seq || !subs.length) return;
      $('#film-subs').textContent = 'Subtitle files: ' + subs.map(s => s.name).join(', ');
      $('#film-subs').hidden = false;
    }).catch(() => { /* optional */ });
    siblings('video').then(all => {
      const others = all.filter(f => f.name !== file.name);
      if (mySeq !== seq || !others.length) return;
      const next = all.findIndex(f => f.name === file.name);
      const list = all.slice(next + 1).concat(all.slice(0, Math.max(next, 0))).slice(0, 40);
      const box = $('#film-more');
      box.innerHTML = '<h2>More in this folder</h2><div class="film-row">' + list.map(f => {
        const i = filmInfo(f.name);
        const img = thumbUrl(f);
        return `<a class="tile" href="${esc(f.href)}" title="${esc(f.name)}"><span class="tile-media">${icon('video')}${img ? `<img loading="lazy" decoding="async" src="${esc(img)}" alt="" onerror="this.remove()">` : ''}<span class="tile-play">${icon('play')}</span></span>
  <span class="tile-body"><span class="tile-name">${esc(i.sub || i.title)}</span><span class="tile-meta">${esc([i.episode || i.year, UI.display_size ? formatSize(f.size) : ''].filter(Boolean).join(' · '))}</span></span></a>`;
      }).join('') + '</div>';
      box.hidden = false;
    }).catch(() => { /* optional */ });
  }

  // ---- Full-window player ----
  function openTheater(file, mySeq) {
    const box = document.createElement('div');
    box.className = 'theater';
    box.innerHTML = `<div class="stage" id="preview"></div>
<div class="theater-top"><button class="btn btn-ghost btn-icon" id="theater-back" aria-label="Back">${icon('back')}</button><span>${esc(filmInfo(file.name).title)}</span></div>`;
    content().innerHTML = '';
    document.body.appendChild(box);
    document.body.classList.add('theater-on');
    let idle;
    const wake = () => {
      box.classList.remove('idle');
      clearTimeout(idle);
      idle = setTimeout(() => { if (!box.querySelector('.spinner, .empty')) box.classList.add('idle'); }, 3000);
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
    });
    const stage = $('#preview');
    previewVideo(stage, file, absLink(file.link), mySeq).catch(err => { if (mySeq === seq) stage.innerHTML = errorState(err); });
  }
  // Closing the player always lands on the details of the video that was playing.
  function leaveTheater() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (history.state?.film) { landOn = detailUrl(); history.back(); } else navigate(detailUrl(), true);
  }

  function renderViewer(file, mySeq) {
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
        <button class="btn" id="copy-link">${icon('link')}Copy link</button>
        ${kind === 'audio' ? openInMenu(file, url, true) : ''}`;
    }

    $('.viewer').outerHTML = `<section class="viewer card">
  <div class="viewer-head">
    <div class="viewer-title">${iconFor(file)}<div><h1 title="${esc(file.name)}">${esc(file.name)}</h1><p class="muted">${esc(meta.join(' · '))}</p></div></div>
    <div class="viewer-actions">${actions}</div>
  </div>
  <div class="viewer-body" id="preview"></div>
</section>`;
    $('#copy-link')?.addEventListener('click', () => copyText(url));

    const box = $('#preview');
    const previewers = { audio: previewAudio, image: previewImage, pdf: previewPdf, code: previewText };
    if (gd) box.innerHTML = emptyState(gd.icon, 'Export to download', `${gd.name}s can't be previewed here. Choose a format above.`);
    else if (previewers[kind] && !(UI.disable_player && kind === 'audio')) {
      Promise.resolve(previewers[kind](box, file, url, mySeq)).catch(err => { if (mySeq === seq) box.innerHTML = errorState(err); });
    }
    else box.innerHTML = emptyState(kind === 'file' ? 'file' : kind, 'No preview available', noDownload ? '' : 'Download the file to open it.');
  }

  // Siblings of the current file (for galleries, playlists and subtitles), from the parent folder.
  // `kind` is a kindOf() value or a filter function.
  async function siblings(kind) {
    if (route.fallback) return [];
    const parent = location.pathname.replace(/[^/]*$/, '');
    let c = fresh('p:' + parent);
    if (!c || !c.done) {
      const items = [];
      let token = null, index = 0;
      for (let i = 0; i < 10; i++) {
        const res = await post(parent, { page_token: token, page_index: index, password: savedPassword(parent) });
        items.push(...(res?.data?.files || []));
        token = res.nextPageToken; index = (res.curPageIndex || 0) + 1;
        if (!token) break;
      }
      c = { items };
      listCache.set('p:' + parent, { items, next: null, index, done: true, t: Date.now() });
    }
    const keep = typeof kind === 'function' ? kind : f => kindOf(f) === kind;
    return c.items.filter(keep).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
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

  // Resume where you stopped (per file path, last 100 videos).
  const POS_KEY = 'gdi-pos';
  function savedPos(key) { try { return (JSON.parse(localStorage.getItem(POS_KEY)) || {})[key] || 0; } catch (_) { return 0; } }
  function savePos(key, t, d) {
    try {
      const all = JSON.parse(localStorage.getItem(POS_KEY)) || {};
      delete all[key];
      if (t > 5 && d && t < d - 10) all[key] = Math.floor(t);
      const keys = Object.keys(all);
      if (keys.length > 100) delete all[keys[0]];
      localStorage.setItem(POS_KEY, JSON.stringify(all));
    } catch (_) { /* storage full or blocked */ }
  }
  const posKey = () => location.pathname + (route.fallback ? '?id=' + route.id : '');
  function rememberPosition(video) {
    if (PLAYER.remember_position === false) return;
    const key = posKey();
    let last = 0;
    const resume = () => { const t = savedPos(key); if (t && t < video.duration - 10) video.currentTime = t; };
    if (video.localName === 'movi-player') { /* starts at "startat" by itself */ } else if (video.readyState >= 1) resume(); else video.addEventListener('loadedmetadata', resume, { once: true });
    video.addEventListener('timeupdate', () => { if (!video.paused && Date.now() - last > 4000) { last = Date.now(); savePos(posKey(), video.currentTime, video.duration); } });
    video.addEventListener('ended', () => savePos(posKey(), 0, 0));
  }

  async function previewVideo(box, file, url, mySeq) {
    const poster = UI.poster || thumbUrl(file, true);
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
      art.on('ready', () => { rememberPosition(art.video); start(art); });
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
        persist: 'volume muted speed audiolang subtitlelang', persistkey: 'gdi',
      };
      for (const [k, val] of Object.entries(attrs)) el.setAttribute(k, val);
      // Start with a subtitle file only when it is in the visitor's language or names none; the menu has the rest.
      const mine = (navigator.language || 'en').slice(0, 2).toLowerCase();
      const load = (f, list, next) => {
        const info = filmInfo(f.name);
        const art = UI.poster || thumbUrl(f, true);
        const at = PLAYER.remember_position === false ? 0 : savedPos(posKey());
        el.setAttribute('title', [info.title, info.episode, info.sub].filter(Boolean).join(' · '));
        if (art) el.setAttribute('poster', art); else el.removeAttribute('poster');
        if (at) el.setAttribute('startat', at); else el.removeAttribute('startat');
        const own = list.findIndex(s => !s.lang || s.lang.startsWith(mine));
        if (!next) {
          el.innerHTML = trackTags(list, own);
          el.src = absLink(f.link);
          return;
        }
        // Once running, Movi reads new subtitle files only from here, not from <track> tags.
        el.innerHTML = '';
        el.source({ video: { src: absLink(f.link) }, subtitles: list.map(s => ({ src: s.vtt, lang: s.lang || 'und', label: s.name, format: 'vtt' })) });
        if (own >= 0) el.addEventListener('loadeddata', () => el.selectSubtitleLang(list[own].lang || 'und'), { once: true });
      };
      load(file, tracks);
      rememberPosition(el);
      box.replaceChildren(el);
      el.addEventListener('back', e => { e.preventDefault(); leaveTheater(); });
      onLeave(() => { el.pause(); el.remove(); });
      // Previous and Next walk the videos in this folder without leaving fullscreen. Episodes follow on by themselves.
      const all = (await siblings('video').catch(() => [])).filter(f => extOf(f) !== 'm3u8');
      const at = all.findIndex(f => f.name === file.name);
      if (mySeq !== seq || at < 0 || all.length < 2) return;
      if (filmInfo(file.name).episode) el.setAttribute('autoadvance', '5');
      el.playlist = all.map(f => ({ title: filmInfo(f.name).title, poster: thumbUrl(f) || undefined }));
      el.playlistIndex = at;
      el.addEventListener('itemchange', async e => {
        e.preventDefault();
        const f = all[e.detail.index];
        if (!f || f.name === safeDecode(location.pathname.split('/').pop())) return;
        if (PLAYER.remember_position !== false && !el.ended) savePos(posKey(), el.currentTime, el.duration);
        el.pause();
        history.replaceState(history.state, '', f.href + '&play=1');
        route = parseRoute();
        lastFile = { key: location.pathname, file: f, t: Date.now() };
        setTitle(f.name);
        const more = await withTimeout(findSubtitles(f).then(vttTracks), 5000, []);
        if (mySeq !== seq || lastFile.file !== f) return;
        load(f, more, true);
        el.playlistIndex = e.detail.index; // a new source drops the place in the list
        start(el); // clears the pause above, which would otherwise hold this one back too
      });
    } else if (p === 'videojs') {
      box.innerHTML = '<video id="vjs" class="video-js vjs-big-play-centered" controls preload="metadata"' + (poster ? ' poster="' + esc(poster) + '"' : '') + '><source src="' + esc(url) + '" type="' + (isHls ? 'application/x-mpegURL' : esc(type)) + '">' + trackTags(tracks) + '</video>';
      loadCss('https://vjs.zencdn.net/' + PLAYER.videojs_version + '/video-js.css');
      loadScript('https://vjs.zencdn.net/' + PLAYER.videojs_version + '/video.min.js').then(() => {
        const v = window.videojs('vjs', { playbackRates: [0.5, 0.75, 1, 1.25, 1.5, 2], controlBar: { pictureInPictureToggle: true } });
        onLeave(() => v.dispose());
        v.ready(() => { const el = v.tech(true).el(); rememberPosition(el); start(el); });
      });
    } else if (p === 'dplayer') {
      box.innerHTML = '<div id="dplayer"></div>';
      loadCss('https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.css');
      (isHls ? loadHls() : Promise.resolve()).then(() => loadScript('https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.js')).then(() => {
        const dp = new window.DPlayer({ container: $('#dplayer'), screenshot: true, hotkey: true, playbackSpeed: [0.5, 0.75, 1, 1.25, 1.5, 2], theme: accent,
          video: { url, pic: poster, type: isHls ? 'hls' : 'auto' }, subtitle: tracks[0] ? { url: tracks[0].vtt, type: 'webvtt', fontSize: '24px' } : undefined });
        onLeave(() => dp.destroy());
        rememberPosition(dp.video);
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
      start($('#video'));
    } else {
      box.innerHTML = videoTag('plyr', tracks);
      rememberPosition($('#plyr'));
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
    box.innerHTML = `<div class="audio">
  <div class="audio-cover">${cover}</div>
  <div class="audio-main">
    <div class="audio-name" id="audio-name">${esc(file.name)}</div>
    <audio id="audio" controls preload="metadata" src="${esc(url)}"></audio>
  </div>
</div><ol class="playlist" id="playlist" hidden></ol>`;
    const audio = $('#audio');
    let tracks = [];
    try { tracks = await siblings('audio'); } catch (_) { return; }
    if (mySeq !== seq || tracks.length < 2) return;
    let cur = tracks.findIndex(t => t.name === file.name);
    const list = $('#playlist');
    const paint = () => {
      list.innerHTML = tracks.map((t, i) => `<li class="${i === cur ? 'active' : ''}" data-i="${i}">${icon(i === cur ? 'play' : 'audio', 'sm')}<span>${esc(t.name)}</span><span class="muted">${esc(formatSize(t.size))}</span></li>`).join('');
    };
    const play = i => {
      cur = i;
      audio.src = absLink(tracks[i].link);
      $('#audio-name').textContent = tracks[i].name;
      history.replaceState(null, '', tracks[i].href);
      setTitle(tracks[i].name);
      audio.play().catch(() => {});
      paint();
    };
    list.hidden = false;
    paint();
    list.addEventListener('click', e => { const li = e.target.closest('li'); if (li) play(+li.dataset.i); });
    audio.addEventListener('ended', () => { if (cur < tracks.length - 1) play(cur + 1); });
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
