// Google Drive Index (GDI) v3.1.0 · build c8540a4
// A serverless Google Drive directory listing for Cloudflare Workers.
//
// The built file (dist/worker.js) is self-contained: the web UI is embedded, so you can
// paste it straight into the Cloudflare dashboard. Edit the config below, or generate a
// ready-made file with the generator (generator/worker.js).
//
// Values written as env('NAME', fallback) can also come from Worker variables/secrets
// (Settings → Variables) or, for local development, from the .dev.vars file.

import { env as bindings } from 'cloudflare:workers';

const env = (name, fallback) => {
  const v = bindings[name];
  return v !== undefined && v !== null && v !== '' && v !== 'replace-me' ? v : fallback; // placeholder set by scripts/deploy.js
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

const drive_id = env('DRIVE_ID', 'root'); // 'root' for all of My Drive, or the ID of a folder or shared drive

const authConfig = {
  "siteName": env('SITE_NAME', 'Google Drive Index'), // Website name
  "client_id": env('CLIENT_ID', ''), // OAuth client ID from Google Cloud Console
  "client_secret": env('CLIENT_SECRET', ''), // OAuth client secret
  "refresh_token": env('REFRESH_TOKEN', ''), // OAuth refresh token
  "service_account": false, // true to use the service account(s) above instead of OAuth
  "service_account_json": randomserviceaccount, // do not edit
  "files_list_page_size": 100,
  "search_result_list_page_size": 100,
  "enable_cors_file_down": false, // add Access-Control-Allow-Origin: * to downloads
  "enable_password_file_verify": false, // folders with a ".password" file (and everything inside them) ask for that password
  "direct_link_protection": false, // only allow pages and downloads opened from this site (stops hotlinking)
  "disable_anonymous_download": false, // require a login session for download links too
  "file_link_expiry": 7, // days before a generated download link stops working
  "search_all_drives": true, // search every drive listed in "roots", not only the current one
  "enable_login": envBool('ENABLE_LOGIN', false), // require users to sign in
  "enable_signup": false, // reserved
  "enable_social_login": false, // allow "Sign in with Google" for listed users
  "google_client_id_for_login": "", // OAuth client used for "Sign in with Google"
  "google_client_secret_for_login": "",
  "redirect_domain": "", // this site's origin for the Google sign-in redirect, e.g. https://index.example.com
  "login_database": "Local", // "Local" (users_list below) | "KV" (usernames can't end in _session or _ip) | "D1"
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
      "id": drive_id,
      "type": env('DRIVE_TYPE', drive_id === 'root' ? 'root' : /^0A[\w-]{17}$/.test(drive_id) ? 'shared_drive' : 'folder'), // "root" (My Drive) | "folder" | "shared_drive"
      "name": env('DRIVE_NAME', 'My Drive'),
      "protect_file_link": false // only allow this drive's downloads when opened from this site
    }
  ]
};

// Encryption keys (64 hex characters each). Generate with `npm run keys`.
// If left empty they are derived from your Drive credentials, which is safe but means
// links change whenever the credentials change. Without any credentials to derive from, the
// worker refuses to start rather than use a guessable key.
const crypto_base_key = env('CRYPTO_BASE_KEY', '');
const hmac_base_key = env('HMAC_BASE_KEY', '');

const uiConfig = {
  "theme": "auto", // "auto" | "dark" | "light"
  "accent_color": "#6366f1", // any CSS colour
  "version": "3.1.0", // do not edit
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
  "player": "movi", // "movi" (switches audio and subtitle tracks inside the video) | "artplayer" | "plyr" | "videojs" | "dplayer" | "jwplayer" | "native"
  "subtitles": true, // load .srt/.vtt/.ass files named like the video (Movie.en.srt, Movie.French.srt) from the same folder
  "remember_position": true, // resume videos where the visitor stopped (stored in their browser)
  "artplayer_version": "5.4.0",
  "movi_version": "0.4.1",
  "videojs_version": "8.12.0",
  "plyr_io_version": "3.7.8",
  "jwplayer_version": "8.16.2"
};

// ============================================================================
// INTERNALS — no need to edit below this line
// ============================================================================

const GDI_VERSION = '3.1.0';
const GDI_BUILD = 'c8540a4'; // short fingerprint of this code, set by the build script
const GDI_ASSETS = {"hash":"3b5af709ab","js":"(()=>{\"use strict\";const E=window.__GDI||{},p=E.ui||{},j=E.player||{},C=E.drives||[],d=(e,t=document)=>t.querySelector(e),D=(e,t=document)=>Array.from(t.querySelectorAll(e)),l=e=>String(e??\"\").replace(/[&<>\"']/g,t=>({\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"})[t]),Be=e=>new Promise(t=>setTimeout(t,e)),le=e=>{try{return decodeURIComponent(e)}catch{return e}},W=(e,t)=>`${e.toLocaleString()} ${t}${e===1?\"\":\"s\"}`;function z(e){const t=Number(e);if(!isFinite(t)||t<0||e===void 0||e===null||e===\"\")return\"\";const n=[\"B\",\"KB\",\"MB\",\"GB\",\"TB\",\"PB\"];let a=0,i=t;for(;i>=1024&&a<n.length-1;)i/=1024,a++;return(a===0?i:i.toFixed(i<10?2:1))+\" \"+n[a]}const Ge=new Intl.DateTimeFormat(void 0,{year:\"numeric\",month:\"short\",day:\"numeric\"}),Ke=new Intl.DateTimeFormat(void 0,{dateStyle:\"medium\",timeStyle:\"short\"}),Se=(e,t)=>{if(!e)return\"\";const n=new Date(e);return isNaN(n)?\"\":(t?Ke:Ge).format(n)},J=e=>(p.second_domain_for_dl&&p.downloaddomain?p.downloaddomain:location.origin)+e,Ce=e=>location.origin+e,ce=e=>Ce(e)+\"&preview=1\";function S(e){return S.cache=S.cache||{},S.cache[e]||(S.cache[e]=new Promise((t,n)=>{const a=document.createElement(\"script\");a.src=e,a.async=!0,a.onload=t,a.onerror=()=>n(new Error(\"Failed to load \"+e)),document.head.appendChild(a)}))}function de(e){if(d(`link[href=\"${e}\"]`))return;const t=document.createElement(\"link\");t.rel=\"stylesheet\",t.href=e,document.head.appendChild(t)}async function pe(e,t=\"Link copied\"){try{await navigator.clipboard.writeText(e)}catch{const a=document.createElement(\"textarea\");a.value=e,a.style.position=\"fixed\",a.style.opacity=\"0\",document.body.appendChild(a),a.select(),document.execCommand(\"copy\"),a.remove()}fe(t)}const X='<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/><path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/>',je={folder:'<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>',file:X,text:X+'<path d=\"M16 13H8M16 17H8M10 9H8\"/>',sheet:X+'<path d=\"M8 13h8M8 17h8M12 11v8\"/>',slides:X+'<rect x=\"8\" y=\"12\" width=\"8\" height=\"6\" rx=\"1\"/>',pdf:X+'<path d=\"M9 15h1.5a1.5 1.5 0 0 0 0-3H9v6M15 12v6M15 12h2\"/>',image:'<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21\"/>',video:'<path d=\"m22 8-6 4 6 4V8Z\"/><rect width=\"14\" height=\"12\" x=\"2\" y=\"6\" rx=\"2\"/>',audio:'<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>',archive:'<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4\"/>',code:'<path d=\"m16 18 6-6-6-6M8 6l-6 6 6 6\"/>',drive:'<path d=\"M22 12H2\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/><path d=\"M6 16h.01M10 16h.01\"/>',search:'<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.3-4.3\"/>',download:'<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5M12 15V3\"/>',link:'<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>',right:'<path d=\"m9 18 6-6-6-6\"/>',left:'<path d=\"m15 18-6-6 6-6\"/>',down:'<path d=\"m6 9 6 6 6-6\"/>',sun:'<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/>',moon:'<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>',auto:'<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\"/><path d=\"M8 21h8M12 17v4\"/>',grid:'<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1.5\"/>',list:'<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>',logout:'<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><path d=\"m16 17 5-5-5-5M21 12H9\"/>',x:'<path d=\"M18 6 6 18M6 6l12 12\"/>',check:'<path d=\"M20 6 9 17l-5-5\"/>',copy:'<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>',external:'<path d=\"M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>',home:'<path d=\"m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/><path d=\"M9 22V12h6v10\"/>',alert:'<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 8v4M12 16h.01\"/>',lock:'<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>',sort:'<path d=\"m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16\"/>',mail:'<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/><path d=\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\"/>',more:'<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>',play:'<path d=\"M6 3l14 9-14 9V3z\"/>',pause:'<path d=\"M6 4h4v16H6zM14 4h4v16h-4z\"/>',bug:'<path d=\"M8 2l1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3 3 0 1 1 6 0v1\"/><path d=\"M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4\"/>'},h=(e,t=\"\")=>`<svg class=\"i ${t}\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">${je[e]||je.file}</svg>`,I=\"application/vnd.google-apps.folder\",He={video:[\"mp4\",\"webm\",\"mkv\",\"mov\",\"m4v\",\"avi\",\"wmv\",\"flv\",\"mpg\",\"mpeg\",\"ts\",\"3gp\",\"asf\",\"rm\",\"rmvb\",\"m3u8\"],audio:[\"mp3\",\"flac\",\"wav\",\"ogg\",\"oga\",\"opus\",\"m4a\",\"aac\",\"wma\",\"alac\"],image:[\"jpg\",\"jpeg\",\"png\",\"gif\",\"webp\",\"avif\",\"bmp\",\"svg\",\"ico\",\"tif\",\"tiff\",\"heic\"],archive:[\"zip\",\"rar\",\"7z\",\"tar\",\"gz\",\"bz2\",\"xz\",\"iso\"],code:[\"txt\",\"md\",\"markdown\",\"json\",\"js\",\"mjs\",\"ts\",\"tsx\",\"jsx\",\"css\",\"scss\",\"html\",\"htm\",\"xml\",\"yml\",\"yaml\",\"toml\",\"ini\",\"cfg\",\"conf\",\"log\",\"csv\",\"tsv\",\"srt\",\"vtt\",\"ass\",\"nfo\",\"sh\",\"bat\",\"ps1\",\"py\",\"rb\",\"php\",\"go\",\"rs\",\"java\",\"kt\",\"c\",\"h\",\"cpp\",\"hpp\",\"cs\",\"swift\",\"sql\",\"lua\",\"r\",\"dart\",\"env\",\"gitignore\"],sheet:[\"xls\",\"xlsx\",\"ods\"],slides:[\"ppt\",\"pptx\",\"odp\"],text:[\"doc\",\"docx\",\"odt\",\"rtf\",\"epub\"]},ne={\"application/vnd.google-apps.document\":{name:\"Google Doc\",icon:\"text\",formats:[\"pdf\",\"docx\",\"txt\"]},\"application/vnd.google-apps.spreadsheet\":{name:\"Google Sheet\",icon:\"sheet\",formats:[\"pdf\",\"xlsx\",\"csv\"]},\"application/vnd.google-apps.presentation\":{name:\"Google Slides\",icon:\"slides\",formats:[\"pdf\",\"pptx\"]},\"application/vnd.google-apps.drawing\":{name:\"Google Drawing\",icon:\"image\",formats:[\"png\",\"pdf\"]}};function N(e){return(e.fileExtension||(e.name.includes(\".\")?e.name.split(\".\").pop():\"\")).toLowerCase()}function ae(e){if(e.mimeType===I)return\"folder\";if(ne[e.mimeType])return\"gdoc\";const t=N(e),n=e.mimeType||\"\";if(t===\"pdf\"||n===\"application/pdf\")return\"pdf\";for(const a of[\"video\",\"audio\",\"image\"])if(He[a].includes(t)||n.startsWith(a+\"/\"))return a;for(const a of[\"archive\",\"code\",\"sheet\",\"slides\",\"text\"])if(He[a].includes(t))return a;return n.startsWith(\"text/\")?\"code\":\"file\"}function me(e){const t=ae(e);return t===\"gdoc\"?h(ne[e.mimeType].icon,\"t-gdoc\"):h(t===\"file\"?\"file\":t,\"t-\"+t)}async function q(e,t={},n=3){let a;for(let i=0;i<n;i++)try{const o=await fetch(e,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify(t)}),s=await o.json().catch(()=>null);if(o.status===401&&E.login)return location.href=\"/login?error=\"+encodeURIComponent(s?.error?.message||\"Please sign in\"),new Promise(()=>{});if(!o.ok)throw new Error(s?.error?.message||s?.message||`Request failed (${o.status})`);if(!s)throw new Error(\"Empty response\");return s}catch(o){if(a=o,/not found|invalid/i.test(o.message))break;i<n-1&&await Be(700*(i+1))}throw a}const Z=e=>\"gdi-pw:\"+e;function ue(e){for(let t=e.replace(/[^/]*$/,\"\");t;t=t.replace(/[^/]*\\/$/,\"\")){const n=sessionStorage.getItem(Z(t));if(n!==null)return n}return\"\"}const he=new Map;function fe(e,t=\"ok\"){let n=d(\"#toasts\");n||(n=document.createElement(\"div\"),n.id=\"toasts\",document.body.appendChild(n));const a=document.createElement(\"div\");a.className=\"toast \"+t,a.innerHTML=h(t===\"error\"?\"alert\":\"check\")+`<span>${l(e)}</span>`,n.appendChild(a),setTimeout(()=>{a.classList.add(\"out\"),setTimeout(()=>a.remove(),250)},2600)}const T={get theme(){return localStorage.getItem(\"gdi-theme\")||\"auto\"},set theme(e){localStorage.setItem(\"gdi-theme\",e)},get view(){return localStorage.getItem(\"gdi-view\")||(p.default_view===\"grid\"?\"grid\":\"list\")},set view(e){localStorage.setItem(\"gdi-view\",e)},get sort(){try{return JSON.parse(localStorage.getItem(\"gdi-sort\"))||{by:\"name\",dir:1}}catch{return{by:\"name\",dir:1}}},set sort(e){localStorage.setItem(\"gdi-sort\",JSON.stringify(e))}};function ge(){let e=T.theme;if([\"auto\",\"light\",\"dark\"].includes(e)||(e=\"auto\"),e===\"auto\"){const n=String(p.theme||\"auto\").toLowerCase();n===\"auto\"?e=matchMedia(\"(prefers-color-scheme: dark)\").matches?\"dark\":\"light\":e=[\"dark\",\"darkly\",\"cyborg\",\"slate\",\"solar\",\"superhero\",\"vapor\",\"quartz\"].includes(n)?\"dark\":\"light\"}document.documentElement.dataset.theme=e;const t=d(\"#theme-btn\");t&&(t.innerHTML=h(T.theme===\"auto\"?\"auto\":T.theme===\"dark\"?\"moon\":\"sun\"),t.title=\"Theme: \"+T.theme)}matchMedia(\"(prefers-color-scheme: dark)\").addEventListener?.(\"change\",ge);function Ie(){const e=location.pathname,t=new URLSearchParams(location.search);if(e===\"/fallback\")return{page:t.has(\"a\")?\"file\":\"list\",fallback:!0,id:t.get(\"id\")||\"\",drive:0};let n=e.match(/^\\/(\\d+):search$/);return n?{page:\"search\",drive:+n[1],q:t.get(\"q\")||\"\"}:(n=e.match(/^\\/(\\d+):(\\/.*)$/),n?{page:n[2].endsWith(\"/\")?\"list\":\"file\",drive:+n[1],path:n[2]}:{page:\"home\",drive:0})}let $=0,_=Ie();function H(e,t=!1){e===location.pathname+location.search&&!t||(history[t?\"replaceState\":\"pushState\"]({y:0},\"\",e),te(),window.scrollTo(0,0))}document.addEventListener(\"click\",e=>{const t=e.target.closest(\"a[href]\");if(!t||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||t.target||t.hasAttribute(\"download\")||t.dataset.native!==void 0)return;const n=new URL(t.href,location.href);n.origin===location.origin&&/^\\/(\\d+:|fallback$|$)/.test(n.pathname)&&(e.preventDefault(),H(n.pathname+n.search))}),window.addEventListener(\"popstate\",()=>te());function We(){return p.logo_image&&p.logo_link_name?`<img src=\"${l(p.logo_link_name)}\" alt=\"${l(E.siteName)}\" style=\"${p.logo_height?`height:${l(p.logo_height)};`:\"height:28px;\"}${p.logo_width?`width:${l(p.logo_width)};`:\"\"}\">`:`<span class=\"brand-mark\"></span><span class=\"brand-name\">${l(p.logo_link_name||E.siteName)}</span>`}function Je(){document.body.classList.toggle(\"fixed-header\",p.fixed_header!==!1),document.body.classList.toggle(\"fixed-footer\",!!p.fixed_footer),ut.innerHTML=`\n<header class=\"topbar\">\n  <div class=\"topbar-inner\">\n    <a class=\"brand\" href=\"/\">${We()}</a>\n    ${C.length>1?`<div class=\"menu\" id=\"drive-menu\">\n      <button class=\"btn btn-ghost drive-btn\" data-menu>${h(\"drive\")}<span class=\"drive-name\"></span>${h(\"down\",\"sm\")}</button>\n      <div class=\"menu-pop\">${C.map((e,t)=>`<a class=\"menu-item\" data-drive=\"${t}\" href=\"/${t}:/\">${h(\"drive\")}<span>${l(e)}</span></a>`).join(\"\")}</div>\n    </div>`:\"\"}\n    <form class=\"search\" id=\"search-form\" role=\"search\">\n      ${h(\"search\")}\n      <input id=\"search-input\" type=\"search\" name=\"q\" placeholder=\"Search files\" autocomplete=\"off\" aria-label=\"Search\">\n      <kbd>/</kbd>\n    </form>\n    <div class=\"top-actions\">\n      ${p.contact_link?`<a class=\"btn btn-ghost btn-icon\" href=\"${l(p.contact_link)}\" target=\"_blank\" rel=\"noopener\" title=\"Contact\">${h(\"mail\")}</a>`:\"\"}\n      <button class=\"btn btn-ghost btn-icon\" id=\"theme-btn\" type=\"button\"></button>\n      ${E.login&&p.show_logout_button!==!1?`<a class=\"btn btn-ghost btn-icon\" href=\"/logout\" data-native title=\"Sign out\">${h(\"logout\")}</a>`:\"\"}\n    </div>\n  </div>\n  <div class=\"progress\" id=\"progress\"></div>\n</header>\n<main id=\"content\" class=\"container\"></main>\n${p.show_quota?'<div class=\"container\"><div class=\"quota\" id=\"quota\" hidden><div class=\"quota-text\"></div><div class=\"quota-bar\"><span></span></div></div></div>':\"\"}\n<footer class=\"footer\"${p.hide_footer?\" hidden\":\"\"}>\n  <div class=\"container footer-inner\">\n    <span>\\xA9 ${l(p.copyright_year||new Date().getFullYear())} ${p.company_link?`<a href=\"${l(p.company_link)}\" target=\"_blank\" rel=\"noopener\">${l(p.company_name||E.siteName)}</a>`:l(p.company_name||E.siteName)}</span>\n    ${p.credit?`<span class=\"muted\">Powered by <a href=\"https://gitlab.com/GoogleDriveIndex/Google-Drive-Index\" target=\"_blank\" rel=\"noopener\">Google Drive Index</a> v${l(E.version)} (${l(E.build)})</span>`:\"\"}\n  </div>\n</footer>\n<div class=\"selbar\" id=\"selbar\" hidden>\n  <span id=\"sel-count\"></span>\n  <button class=\"btn btn-sm\" id=\"sel-copy\">${h(\"copy\")}Copy links</button>\n  <button class=\"btn btn-sm btn-ghost btn-icon\" id=\"sel-clear\" title=\"Clear selection\">${h(\"x\")}</button>\n</div>`,d(\"#theme-btn\").addEventListener(\"click\",()=>{T.theme={auto:\"light\",light:\"dark\",dark:\"auto\"}[T.theme]||\"auto\",ge(),fe(\"Theme: \"+T.theme)}),ge(),d(\"#search-form\").addEventListener(\"submit\",e=>{e.preventDefault();const t=d(\"#search-input\").value.trim();t&&H(`/${_.drive||0}:search?q=${encodeURIComponent(t)}`)}),document.addEventListener(\"click\",e=>{const t=e.target.closest(\"[data-menu]\");D(\".menu.open\").forEach(n=>{(!t||n!==t.parentElement)&&n.classList.remove(\"open\")}),t&&(e.preventDefault(),t.parentElement.classList.toggle(\"open\"))}),document.addEventListener(\"keydown\",e=>{const t=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);e.key===\"/\"&&!t&&(e.preventDefault(),d(\"#search-input\").focus()),e.key===\"Escape\"&&(D(\".menu.open\").forEach(n=>n.classList.remove(\"open\")),t&&document.activeElement.blur(),ve())}),d(\"#sel-copy\").addEventListener(\"click\",()=>{const e=Array.from(P.values());e.length&&pe(e.join(`\n`),W(e.length,\"link\")+\" copied\")}),d(\"#sel-clear\").addEventListener(\"click\",ve),p.show_quota&&Ze(),p.debug_mode&&Q.mount()}function Xe(){const e=d(\".drive-name\");e&&(e.textContent=C[_.drive]||C[0]||\"\"),D(\"#drive-menu .menu-item\").forEach(n=>n.classList.toggle(\"active\",+n.dataset.drive===_.drive&&_.page!==\"home\"));const t=d(\"#search-input\");t&&(t.value=_.page===\"search\"?_.q:\"\"),d(\"#drive-menu\")?.toggleAttribute(\"hidden\",_.page===\"home\")}function R(e){const t=d(\"#progress\");t&&t.classList.toggle(\"on\",e)}async function Ze(){try{const n=(await(await fetch(`/${_.drive||0}:quota`)).json()).storageQuota;if(!n)return;const a=+n.usage||0,i=+n.limit||0,o=i?Math.min(100,a/i*100):0,s=d(\"#quota\");d(\".quota-text\",s).textContent=i?`${z(a)} of ${z(i)} used (${o.toFixed(1)}%)`:`${z(a)} used`,d(\".quota-bar span\",s).style.width=o+\"%\",s.classList.toggle(\"warn\",o>90),s.hidden=!1}catch{}}const P=new Map;function ie(){const e=d(\"#selbar\");if(!e)return;e.hidden=P.size===0,d(\"#sel-count\").textContent=W(P.size,\"file\")+\" selected\";const t=d(\"#select-all\");if(t){const n=D(\".row-check\");t.checked=n.length>0&&n.every(a=>a.checked),t.indeterminate=!t.checked&&n.some(a=>a.checked)}}function ve(){P.clear(),D(\".row-check\").forEach(e=>{e.checked=!1,e.closest(\".item\")?.classList.remove(\"selected\")}),ie()}function we(e){return`<nav class=\"crumbs\" aria-label=\"Breadcrumb\">${e.map((t,n)=>{const a=n===e.length-1,i=`${t.icon?h(t.icon,\"sm\"):\"\"}<span>${l(t.label)}</span>`;return(n?h(\"right\",\"sep\"):\"\")+(a||!t.href?`<span class=\"crumb current\" title=\"${l(t.label)}\">${i}</span>`:`<a class=\"crumb\" href=\"${l(t.href)}\" title=\"${l(t.label)}\">${i}</a>`)}).join(\"\")}</nav>`}function Pe(e,t,n){const a=[{label:C[e]||\"Drive\",href:`/${e}:/`,icon:\"drive\"}],i=t.split(\"/\").filter(Boolean);let o=`/${e}:/`;return i.forEach((s,g)=>{const w=g===i.length-1;o+=s+(w&&n?\"\":\"/\"),a.push({label:le(s),href:o})}),C.length>1&&a.unshift({label:\"Home\",href:\"/\",icon:\"home\"}),we(a)}const O=(e,t,n=\"\",a=\"\")=>`<div class=\"empty\">${h(e)}<h3>${l(t)}</h3>${n?`<p>${l(n)}</p>`:\"\"}${a}</div>`,Y=e=>O(\"alert\",\"Something went wrong\",String(e?.message||e),'<button class=\"btn\" onclick=\"location.reload()\">Try again</button>'),ye=e=>`<div class=\"skeleton\">${'<div class=\"sk-row\"><span></span><span></span><span></span></div>'.repeat(e)}</div>`;function F(e){document.title=e?`${e} \\xB7 ${E.siteName}`:E.siteName}const A=()=>d(\"#content\");function De(){if(C.length===1)return H(\"/0:/\",!0);F(\"\"),A().innerHTML=`\n<section class=\"hero\">\n  <h1>${l(E.siteName)}</h1>\n  <p class=\"muted\">${W(C.length,\"drive\")} available</p>\n</section>\n<div class=\"drive-grid\">${C.map((e,t)=>`\n  <a class=\"drive-card\" href=\"/${t}:/\">\n    <span class=\"drive-card-icon\">${h(\"drive\")}</span>\n    <span class=\"drive-card-name\">${l(e)}</span>\n    ${h(\"right\",\"chev\")}\n  </a>`).join(\"\")}\n</div>`}function be(e){const t=T.view,n=T.sort;return`\n${e}\n<div id=\"head-md\" class=\"markdown card\" hidden></div>\n<div class=\"toolbar\">\n  <div class=\"filter\">${h(\"search\",\"sm\")}<input id=\"filter\" type=\"search\" placeholder=\"Filter this folder\" autocomplete=\"off\"></div>\n  <div class=\"toolbar-right\">\n    <span class=\"muted count\" id=\"count\"></span>\n    <label class=\"select\" title=\"Sort\">${h(\"sort\",\"sm\")}\n      <select id=\"sort\">\n        ${[[\"name\",1,\"Name A\\u2013Z\"],[\"name\",-1,\"Name Z\\u2013A\"],[\"date\",-1,\"Newest\"],[\"date\",1,\"Oldest\"],[\"size\",-1,\"Largest\"],[\"size\",1,\"Smallest\"]].map(([a,i,o])=>`<option value=\"${a}:${i}\"${n.by===a&&n.dir===i?\" selected\":\"\"}>${o}</option>`).join(\"\")}\n      </select>\n    </label>\n    <div class=\"segmented\" role=\"group\" aria-label=\"View\">\n      <button class=\"btn btn-ghost btn-icon${t===\"list\"?\" active\":\"\"}\" data-view=\"list\" title=\"List view\">${h(\"list\")}</button>\n      <button class=\"btn btn-ghost btn-icon${t===\"grid\"?\" active\":\"\"}\" data-view=\"grid\" title=\"Grid view\">${h(\"grid\")}</button>\n    </div>\n  </div>\n</div>\n<div class=\"card listing ${t}\" id=\"listing\">\n  ${t===\"list\"?`<div class=\"list-head\">\n    ${p.allow_selecting_files?'<input type=\"checkbox\" id=\"select-all\" class=\"check\" aria-label=\"Select all\">':\"<span></span>\"}\n    <span>Name</span><span class=\"col-size\">${p.display_size?\"Size\":\"\"}</span><span class=\"col-date\">${p.display_time?\"Modified\":\"\"}</span><span></span>\n  </div>`:\"\"}\n  <div id=\"items\">${ye(8)}</div>\n  <div id=\"sentinel\"></div>\n</div>\n<div id=\"readme-md\" class=\"markdown card\" hidden></div>`}function $e(e){const t=$,n=e.cached||{items:[],next:null,index:0,done:!1};let a=!1,i=\"\";const o=d(\"#items\"),s=d(\"#listing\");function g(){const{by:r,dir:c}=T.sort,f=n.items.filter(u=>!i||u.name.toLowerCase().includes(i)),M=f.filter(u=>u.mimeType===I),L=f.filter(u=>u.mimeType!==I),y=(u,x)=>r===\"size\"?c*((+u.size||0)-(+x.size||0)):r===\"date\"?c*(new Date(u.modifiedTime||0)-new Date(x.modifiedTime||0)):c*u.name.localeCompare(x.name,void 0,{numeric:!0,sensitivity:\"base\"});return M.sort(r===\"size\"?(u,x)=>u.name.localeCompare(x.name,void 0,{numeric:!0}):y),L.sort(y),M.concat(L)}function w(r,c){const f=r.mimeType===I,M=e.hrefFor(r),L=r.link?J(r.link):\"\",y=ne[r.mimeType],u=p.allow_selecting_files&&!f&&L,x=u&&P.has(L),U=!f&&p.display_size?z(r.size):\"\",V=p.display_time?Se(r.modifiedTime):\"\",Ve=f?\"\":`\n        <button class=\"btn btn-ghost btn-icon act\" data-act=\"copy\" title=\"Copy link\">${h(\"link\")}</button>\n        ${p.display_download?y?`<a class=\"btn btn-ghost btn-icon act\" href=\"${l(L)}&fmt=${y.formats[0]}\" title=\"Export as ${y.formats[0].toUpperCase()}\" download>${h(\"download\")}</a>`:`<a class=\"btn btn-ghost btn-icon act\" href=\"${l(L)}\" title=\"Download\" download>${h(\"download\")}</a>`:\"\"}`,Ee=M?`href=\"${l(M)}\"`:'href=\"#\" data-open=\"1\"',qe=u?`<input type=\"checkbox\" class=\"check row-check\" data-link=\"${l(L)}\"${x?\" checked\":\"\"} aria-label=\"Select ${l(r.name)}\">`:'<span class=\"check-gap\"></span>';if(T.view===\"grid\"){const re=ae(r),Ae=r.hasThumbnail&&r.link&&(re===\"image\"||re===\"video\")?`<img loading=\"lazy\" decoding=\"async\" src=\"${l(Ce(r.link))}&thumb=1\" alt=\"\" onerror=\"this.remove()\">`:\"\";return`<div class=\"item tile${f?\" folder\":\"\"}${x?\" selected\":\"\"}\" data-idx=\"${c}\">\n  <a class=\"tile-media t-${re}\" ${Ee}>${me(r)}${Ae}${re===\"video\"&&Ae?`<span class=\"tile-play\">${h(\"play\")}</span>`:\"\"}</a>\n  <div class=\"tile-body\">\n    ${u?qe:\"\"}\n    <a class=\"tile-name\" ${Ee} title=\"${l(r.name)}\">${l(r.name)}</a>\n    <div class=\"tile-meta\">${l([U,V].filter(Boolean).join(\" \\xB7 \"))}</div>\n  </div>\n  <div class=\"tile-acts\">${Ve}</div>\n</div>`}return`<div class=\"item row${x?\" selected\":\"\"}\" data-idx=\"${c}\">\n  ${qe}\n  <a class=\"row-name\" ${Ee} title=\"${l(r.name)}\">${me(r)}<span>${l(r.name)}</span></a>\n  <span class=\"col-size muted\">${l(U)}</span>\n  <span class=\"col-date muted\">${l(V)}</span>\n  <span class=\"row-acts\">${Ve}</span>\n</div>`}let v=[];function k(){if(t!==$)return;v=g(),!n.items.length&&n.done?o.innerHTML=e.emptyHtml||O(\"folder\",\"This folder is empty\"):!v.length&&i?o.innerHTML=O(\"search\",\"No matches\",`Nothing here matches \\u201C${i}\\u201D.`):o.innerHTML=v.map(w).join(\"\")+(n.done?\"\":ye(2));const r=n.items.filter(L=>L.mimeType===I).length,c=n.items.length-r,f=n.items.reduce((L,y)=>L+(+y.size||0),0),M=[];r&&M.push(W(r,\"folder\")),c&&M.push(W(c,\"file\")),p.display_size&&f&&M.push(z(f)),d(\"#count\").textContent=M.join(\" \\xB7 \")+(n.done?\"\":\" \\u2026\"),ie()}async function m(){if(!(a||n.done||t!==$)){a=!0,R(!0);try{const r=await e.fetchPage(n.next,n.index);if(t!==$)return;if(r?.error?.code===401){n.done=!0,e.onPassword?.(r.error.lock);return}const c=r?.data?.files||[];n.items.push(...c),n.next=r.nextPageToken||null,n.index=(r.curPageIndex||0)+1,n.done=!n.next,e.cacheKey&&he.set(e.cacheKey,{...n,items:n.items.slice(),t:Date.now()}),k(),n.done&&e.onDone?.(n.items)}catch(r){if(t!==$)return;n.items.length?fe(r.message,\"error\"):o.innerHTML=Y(r),n.done=!0}finally{a=!1,R(!1)}!n.done&&t===$&&b(d(\"#sentinel\"))&&m()}}function b(r){return r?r.getBoundingClientRect().top<innerHeight+600:!1}const G=new IntersectionObserver(r=>{r.some(c=>c.isIntersecting)&&m()},{rootMargin:\"600px\"});G.observe(d(\"#sentinel\"));const K=()=>{t!==$&&G.disconnect()};window.addEventListener(\"popstate\",K,{once:!0}),d(\"#filter\").addEventListener(\"input\",r=>{i=r.target.value.trim().toLowerCase(),k()}),d(\"#sort\").addEventListener(\"change\",r=>{const[c,f]=r.target.value.split(\":\");T.sort={by:c,dir:+f},k()}),D(\"[data-view]\").forEach(r=>r.addEventListener(\"click\",()=>{if(T.view===r.dataset.view)return;T.view=r.dataset.view,D(\"[data-view]\").forEach(f=>f.classList.toggle(\"active\",f===r)),s.classList.toggle(\"grid\",T.view===\"grid\"),s.classList.toggle(\"list\",T.view===\"list\");const c=d(\".list-head\",s);if(c)c.hidden=T.view===\"grid\";else if(T.view===\"list\"){te();return}k()})),s.addEventListener(\"change\",r=>{if(r.target.id===\"select-all\")D(\".row-check\",s).forEach(c=>{c.checked=r.target.checked,c.closest(\".item\").classList.toggle(\"selected\",c.checked),c.checked?P.set(c.dataset.link,c.dataset.link):P.delete(c.dataset.link)}),ie();else if(r.target.classList.contains(\"row-check\")){const c=r.target;c.closest(\".item\").classList.toggle(\"selected\",c.checked),c.checked?P.set(c.dataset.link,c.dataset.link):P.delete(c.dataset.link),ie()}}),s.addEventListener(\"click\",r=>{const c=r.target.closest(\".item\");if(!c)return;const f=v[+c.dataset.idx];if(!f)return;if(r.target.closest(\"[data-act]\")?.dataset.act===\"copy\"){r.preventDefault(),pe(J(f.link));return}r.target.closest(\"[data-open]\")&&e.onOpen&&(r.preventDefault(),e.onOpen(f))}),n.items.length&&(k(),n.done&&e.onDone?.(n.items)),m()}async function ze(e,t){await Promise.all([S(\"https://cdn.jsdelivr.net/npm/marked@13.0.3/marked.min.js\"),S(\"https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js\")]),e.innerHTML=window.DOMPurify.sanitize(window.marked.parse(t)),e.hidden=!1}function Ne(e){const t=$,n=i=>e.find(o=>o.name.toLowerCase()===i&&o.link),a=[];if(p.render_head_md){const i=n(\"head.md\");i&&a.push([i,\"#head-md\"])}if(p.render_readme_md){const i=n(\"readme.md\");i&&a.push([i,\"#readme-md\"])}a.forEach(async([i,o])=>{try{const s=\"gdi-md:\"+i.name+i.modifiedTime+i.size;let g=sessionStorage.getItem(s);if(g===null){const w=await fetch(ce(i.link));if(!w.ok)return;g=await w.text();try{sessionStorage.setItem(s,g)}catch{}}t===$&&await ze(d(o),g)}catch{}})}function Ye(){const e=_;if(e.fallback){F(\"Shared folder\"),A().innerHTML=be(we([{label:\"Home\",href:\"/\",icon:\"home\"},{label:\"Shared folder\"}]));const a=Z(e.id);$e({fetchPage:(i,o)=>q(\"/0:fallback\",{id:e.id,type:\"folder\",page_token:i,page_index:o,password:sessionStorage.getItem(a)||\"\"}),onPassword:()=>Le(d(\"#items\"),a),hrefFor:i=>`/fallback?id=${encodeURIComponent(i.id)}${i.mimeType===I?\"\":\"&a=view\"}`,cacheKey:\"fb:\"+e.id,cached:ke(\"fb:\"+e.id),onDone:Ne});return}const t=e.path.split(\"/\").filter(Boolean);F(t.length?le(t[t.length-1]):C[e.drive]),A().innerHTML=be(Pe(e.drive,e.path,!1));const n=location.pathname;$e({fetchPage:(a,i)=>q(n,{page_token:a,page_index:i,password:ue(n)}),hrefFor:a=>n+encodeURIComponent(a.name)+(a.mimeType===I?\"/\":\"?a=view\"),cacheKey:\"p:\"+n,cached:ke(\"p:\"+n),onDone:Ne,onPassword:a=>Le(d(\"#items\"),Z(`/${e.drive}:${a||e.path}`))})}function ke(e){const t=he.get(e);return!t||Date.now()-t.t>300*1e3?null:{items:t.items.slice(),next:t.next,index:t.index,done:t.done}}function Le(e,t){const n=sessionStorage.getItem(t)!==null;sessionStorage.removeItem(t),e.innerHTML=`<form class=\"password-form\" id=\"pw-form\">${h(\"lock\")}<h3>${n?\"Wrong password, try again\":\"This folder is password protected\"}</h3>\n      <input type=\"password\" class=\"input\" id=\"pw\" placeholder=\"Password\" autofocus required>\n      <button class=\"btn btn-primary\">Unlock</button></form>`,d(\"#pw-form\").addEventListener(\"submit\",a=>{a.preventDefault(),sessionStorage.setItem(t,d(\"#pw\").value),te()})}function Qe(){const e=_;F(\"Search: \"+e.q),A().innerHTML=be(`<div class=\"page-head\"><h1>Results for \\u201C${l(e.q)}\\u201D</h1><p class=\"muted\">in ${l(C[e.drive]||\"Drive\")}</p></div>`),d(\"#filter\").placeholder=\"Filter results\",$e({fetchPage:(t,n)=>q(`/${e.drive}:search`,{q:e.q,page_token:t,page_index:n}),hrefFor:()=>null,onOpen:et,emptyHtml:O(\"search\",\"No results\",`Nothing matched \\u201C${e.q}\\u201D. Try fewer or different words.`)})}async function et(e){const t=e.mimeType===I,n=`/fallback?id=${encodeURIComponent(e.id)}${t?\"\":\"&a=view\"}`;R(!0);try{const a=await fetch(`/${e.rootIdx>=0?e.rootIdx:_.drive}:id2path`,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({id:e.id})}),i=await a.json().catch(()=>({}));if(a.ok&&i.path)return H(i.path+(t?\"\":\"?a=view\"))}catch{}finally{R(!1)}H(n)}async function tt(){const e=_,t=$,n=e.fallback?\"\":le(e.path.split(\"/\").pop());F(n||\"File\"),A().innerHTML=`${e.fallback?we([{label:\"Home\",href:\"/\",icon:\"home\"},{label:\"File\"}]):Pe(e.drive,e.path,!0)}\n<section class=\"viewer card\"><div class=\"viewer-head\">${ye(1)}</div><div class=\"viewer-body\"><div class=\"spinner\"></div></div></section>`,R(!0);let a;try{a=e.fallback?await q(\"/0:fallback\",{id:e.id,password:sessionStorage.getItem(Z(e.id))||\"\"}):await q(location.pathname,{password:ue(location.pathname)})}catch(i){t===$&&(d(\".viewer\").outerHTML=`<section class=\"card\">${Y(i)}</section>`);return}finally{R(!1)}if(t===$){if(a.error?.code===401)return Le(d(\".viewer\"),Z(e.fallback?e.id:`/${e.drive}:${a.error.lock}`));if(a.mimeType===I)return H(location.pathname+\"/\",!0);F(a.name),at(a,t)}}const nt=[[\"VLC\",e=>`vlc://${e}`],[\"PotPlayer\",e=>`potplayer://${e}`],[\"IINA\",e=>`iina://weblink?url=${encodeURIComponent(e)}`],[\"nPlayer\",e=>`nplayer-${e}`],[\"MX Player\",(e,t)=>`intent:${e}#Intent;package=com.mxtech.videoplayer.ad;S.title=${encodeURIComponent(t)};end`],[\"MX Player Pro\",(e,t)=>`intent:${e}#Intent;package=com.mxtech.videoplayer.pro;S.title=${encodeURIComponent(t)};end`],[\"mpv (Android)\",e=>`intent://${e.replace(/^https?:\\/\\//,\"\")}#Intent;type=video/any;package=is.xyz.mpv;scheme=https;end;`],[\"mpv\",e=>`mpv://${btoa(e)}`],[\"1DM\",(e,t)=>`intent:${e}#Intent;component=idm.internet.download.manager/idm.internet.download.manager.Downloader;S.title=${encodeURIComponent(t)};end`]];function at(e,t){const n=ae(e),a=J(e.link),i=ne[e.mimeType],o=n===\"video\"&&p.disable_video_download||n===\"audio\"&&p.disable_audio_download,s=[i?i.name:N(e).toUpperCase(),z(e.size),Se(e.modifiedTime,!0)].filter(Boolean),g=n===\"video\"||n===\"audio\";let w=\"\";i?w=i.formats.map((m,b)=>`<a class=\"btn${b===0?\" btn-primary\":\"\"}\" href=\"${l(a)}&fmt=${m}\" download>${h(\"download\")}${m.toUpperCase()}</a>`).join(\"\"):o||(w=`<a class=\"btn btn-primary\" href=\"${l(a)}\" download>${h(\"download\")}Download</a>\n        <button class=\"btn\" id=\"copy-link\">${h(\"link\")}Copy link</button>\n        ${g?`<div class=\"menu\"><button class=\"btn\" data-menu>${h(\"external\")}Open in${h(\"down\",\"sm\")}</button>\n          <div class=\"menu-pop right\">${nt.map(([m,b])=>`<a class=\"menu-item\" href=\"${l(b(a,e.name))}\" data-native>${l(m)}</a>`).join(\"\")}</div></div>`:\"\"}`),d(\".viewer\").outerHTML=`<section class=\"viewer card\">\n  <div class=\"viewer-head\">\n    <div class=\"viewer-title\">${me(e)}<div><h1 title=\"${l(e.name)}\">${l(e.name)}</h1><p class=\"muted\">${l(s.join(\" \\xB7 \"))}</p></div></div>\n    <div class=\"viewer-actions\">${w}</div>\n  </div>\n  <div class=\"viewer-body\" id=\"preview\"></div>\n</section>`,d(\"#copy-link\")?.addEventListener(\"click\",()=>pe(a));const v=d(\"#preview\"),k={video:lt,audio:ct,image:dt,pdf:pt,code:mt};i?v.innerHTML=O(i.icon,\"Export to download\",`${i.name}s can't be previewed here. Choose a format above.`):k[n]&&!(p.disable_player&&g)?Promise.resolve(k[n](v,e,a,t)).catch(m=>{t===$&&(v.innerHTML=Y(m))}):v.innerHTML=O(n===\"file\"?\"file\":n,\"No preview available\",o?\"\":\"Download the file to open it.\")}async function se(e){if(_.fallback)return[];const t=location.pathname.replace(/[^/]*$/,\"\");let n=ke(\"p:\"+t);if(!n||!n.done){const i=[];let o=null,s=0;for(let g=0;g<10;g++){const w=await q(t,{page_token:o,page_index:s,password:ue(t)});if(i.push(...w?.data?.files||[]),o=w.nextPageToken,s=(w.curPageIndex||0)+1,!o)break}n={items:i},he.set(\"p:\"+t,{items:i,next:null,index:s,done:!0,t:Date.now()})}const a=typeof e==\"function\"?e:i=>ae(i)===e;return n.items.filter(a).sort((i,o)=>i.name.localeCompare(o.name,void 0,{numeric:!0})).map(i=>({...i,href:t+encodeURIComponent(i.name)+\"?a=view\"}))}const oe=/\\.(srt|vtt|ass|ssa)$/i;function Re(e){if(!/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(e))return\"\";try{const t=new Intl.DisplayNames([navigator.language||\"en\"],{type:\"language\"}).of(e);return t&&t.toLowerCase()!==e.toLowerCase()?t:\"\"}catch{return\"\"}}async function it(e){if(j.subtitles===!1||_.fallback)return[];const t=await se(s=>oe.test(s.name));if(!t.length)return[];const n=e.name.replace(/\\.[^.]+$/,\"\").toLowerCase();let a=t.filter(s=>s.name.toLowerCase().startsWith(n)),i=!0;!a.length&&(await se(\"video\")).length===1&&(a=t,i=!1);const o=(navigator.language||\"en\").slice(0,2).toLowerCase();return a.map(s=>{const g=i?s.name.slice(n.length).replace(oe,\"\").replace(/^[\\s._-]+/,\"\"):s.name.replace(oe,\"\"),w=g.split(/[\\s._-]+/).filter(Boolean),v=w.find(b=>Re(b))||\"\",k=i?w.map(b=>Re(b)||b).join(\" \"):g,m=N(s).toLowerCase()===\"ssa\"?\"ass\":N(s).toLowerCase();return{name:k||\"Default\",lang:v.toLowerCase(),type:m,url:ce(s.link)}}).sort((s,g)=>g.lang.startsWith(o)-s.lang.startsWith(o)||s.name.localeCompare(g.name))}function st(e){const t=n=>{const[a,i,o]=n.trim().split(\":\");return a.padStart(2,\"0\")+\":\"+i+\":\"+o.padEnd(6,\"0\")};return`WEBVTT\n\n`+e.split(`\n`).filter(n=>/^Dialogue:/.test(n)).map(n=>{const a=n.slice(9).split(\",\");return{start:t(a[1]),end:t(a[2]),text:a.slice(9).join(\",\").replace(/\\{[^}]*\\}/g,\"\").replace(/\\\\N/gi,`\n`).replace(/\\\\h/g,\" \").trim()}}).filter(n=>n.text).sort((n,a)=>n.start<a.start?-1:1).map(n=>`${n.start} --> ${n.end}\n${n.text}\n`).join(`\n`)}const Me=new Map;async function ot(e){return Me.has(e.url)||Me.set(e.url,fetch(e.url).then(t=>t.ok?t.text():Promise.reject(new Error(t.status))).then(t=>(t=t.replace(/^\\uFEFF/,\"\").replace(/\\r\\n?/g,`\n`),e.type===\"ass\"&&(t=st(t)),e.type===\"srt\"&&(t=`WEBVTT\n\n`+t.replace(/(\\d\\d:\\d\\d:\\d\\d),(\\d{3})/g,\"$1.$2\")),URL.createObjectURL(new Blob([t],{type:\"text/vtt\"})))).catch(()=>null)),Me.get(e.url)}async function rt(e){const t=await Promise.all(e.map(ot));return e.map((n,a)=>({...n,vtt:t[a]})).filter(n=>n.vtt)}const Oe=(e,t,n)=>Promise.race([e.catch(()=>n),new Promise(a=>setTimeout(()=>a(n),t))]),xe=\"gdi-pos\";function Te(e){try{return(JSON.parse(localStorage.getItem(xe))||{})[e]||0}catch{return 0}}function Fe(e,t,n){try{const a=JSON.parse(localStorage.getItem(xe))||{};delete a[e],t>5&&n&&t<n-10&&(a[e]=Math.floor(t));const i=Object.keys(a);i.length>100&&delete a[i[0]],localStorage.setItem(xe,JSON.stringify(a))}catch{}}function B(e,t){if(j.remember_position===!1)return;const n=e.localName===\"movi-player\";n&&Te(t)&&e.setAttribute(\"startat\",Te(t));let a=0;const i=()=>{const o=Te(t);o&&o<e.duration-10&&(e.currentTime=o)};n||(e.readyState>=1?i():e.addEventListener(\"loadedmetadata\",i,{once:!0})),e.addEventListener(\"timeupdate\",()=>{!e.paused&&Date.now()-a>4e3&&(a=Date.now(),Fe(t,e.currentTime,e.duration))}),e.addEventListener(\"ended\",()=>Fe(t,0,0))}async function lt(e,t,n,a){const i=p.poster||\"\",o=/\\.m3u8$/i.test(t.name);let s=j.player||\"movi\";s===\"movi\"&&(o||!window.VideoDecoder)&&(s=\"artplayer\");const g=t.mimeType&&t.mimeType.startsWith(\"video/\")&&!/matroska|x-msvideo|x-ms-wmv/.test(t.mimeType)?t.mimeType:\"video/mp4\",w=location.pathname,v=()=>S(\"https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js\");e.classList.add(\"media\"),e.innerHTML='<div class=\"spinner\"></div>';const k=/mkv|avi|wmv|flv|rmvb?|asf/i.test(N(t))?'<p class=\"muted hint\">'+h(\"alert\",\"sm\")+\"Browsers can't play every \"+l(N(t).toUpperCase())+\" file. If it doesn't play, use \\u201COpen in\\u201D.</p>\":\"\",m=await Oe(it(t),4e3,[]);if(a!==$)return;const b=c=>c.length?'<div class=\"subs-bar\">'+h(\"file\",\"sm\")+'<span class=\"muted\">Subtitles:</span>'+c.map(f=>'<span class=\"chip\">'+l(f.name)+\"</span>\").join(\"\")+\"</div>\":\"\",G=(c,f=0)=>c.map((M,L)=>'<track kind=\"subtitles\" label=\"'+l(M.name)+'\" srclang=\"'+l(M.lang||\"und\")+'\" src=\"'+l(M.vtt)+'\"'+(L===f?\" default\":\"\")+\">\").join(\"\"),K=(c,f)=>'<video id=\"'+c+'\" class=\"video\" playsinline controls preload=\"metadata\"'+(i?' poster=\"'+l(i)+'\"':\"\")+'><source src=\"'+l(n)+'\" type=\"'+(o?\"application/x-mpegURL\":l(g))+'\">'+G(f)+\"</video>\";if(s===\"artplayer\"){e.innerHTML='<div id=\"art\" class=\"art-box\"></div>'+b(m)+k;const c=getComputedStyle(document.documentElement).getPropertyValue(\"--accent\").trim()||\"#3b82f6\";try{await Promise.all([S(\"https://cdn.jsdelivr.net/npm/artplayer@\"+(j.artplayer_version||\"5.4.0\")+\"/dist/artplayer.js\"),o?v():null])}catch{e.innerHTML=K(\"video\",[])+k;return}if(a!==$)return;const f=Object.assign(document.createElement(\"input\"),{type:\"file\",accept:\".srt,.vtt,.ass,.ssa\",hidden:!0});e.appendChild(f);const M=[[\"Small\",\"18px\"],[\"Medium\",\"24px\"],[\"Large\",\"32px\"],[\"Huge\",\"42px\"]],L=[];m.length&&L.push({name:\"subs\",width:260,html:\"Subtitle\",tooltip:m[0].name,icon:h(\"file\",\"sm\"),selector:[{html:\"Off\",off:!0},...m.map((u,x)=>({html:l(u.name),default:x===0,url:u.url,type:u.type}))],onSelect(u){return u.off?y.subtitle.show=!1:(y.subtitle.switch(u.url,{name:u.html,type:u.type}),y.subtitle.show=!0),u.html}}),L.push({html:\"Subtitle size\",tooltip:\"Medium\",icon:h(\"file\",\"sm\"),selector:M.map(([u,x])=>({html:u,default:u===\"Medium\",px:x})),onSelect(u){return y.subtitle.style({fontSize:u.px}),u.html}}),L.push({html:\"Load subtitle from device\",icon:h(\"download\",\"sm\"),onClick(){return f.click(),\"Choose\\u2026\"}});const y=new window.Artplayer({container:\"#art\",url:n,poster:i,title:t.name,theme:c,volume:.8,type:o?\"m3u8\":\"\",lang:(navigator.language||\"en\").toLowerCase(),setting:!0,settings:L,playbackRate:!0,aspectRatio:!0,flip:!0,subtitleOffset:!0,pip:!0,screenshot:!0,fullscreen:!0,fullscreenWeb:!0,miniProgressBar:!0,mutex:!0,hotkey:!0,fastForward:!0,lock:!0,gesture:!0,autoOrientation:!0,playsInline:!0,airplay:!0,backdrop:!0,autoSize:!1,autoMini:!1,moreVideoAttr:{preload:\"metadata\"},subtitle:m.length?{url:m[0].url,type:m[0].type,name:m[0].name,escape:!0,encoding:\"utf-8\",style:{fontSize:\"24px\",textShadow:\"0 1px 3px #000, 0 0 6px #000\"}}:{},customType:{m3u8(u,x,U){if(window.Hls&&window.Hls.isSupported()){U.hls&&U.hls.destroy();const V=new window.Hls;V.loadSource(x),V.attachMedia(u),U.hls=V,U.on(\"destroy\",()=>V.destroy())}else u.src=x}}});f.addEventListener(\"change\",()=>{const u=f.files[0];if(!u)return;const x=(u.name.match(oe)||[])[1]||\"srt\";y.subtitle.switch(URL.createObjectURL(u),{name:u.name,type:x.toLowerCase()===\"ssa\"?\"ass\":x.toLowerCase()}),y.subtitle.show=!0,y.notice.show=\"Subtitle: \"+u.name,f.value=\"\"}),y.on(\"ready\",()=>B(y.video,w)),ee(()=>y.destroy(!1));return}const r=m.length&&s!==\"jwplayer\"?await Oe(rt(m),5e3,[]):[];if(a===$)if(s===\"movi\"){const c=\"https://cdn.jsdelivr.net/npm/movi-player@\"+(j.movi_version||\"0.4.1\")+\"/dist/\";try{await S(c+\"element.slim.global.js\")}catch{e.innerHTML=K(\"video\",r)+b(m)+k;return}if(a!==$)return;const f=document.createElement(\"movi-player\"),M={class:\"art-box\",controls:\"\",playsinline:\"\",preload:\"metadata\",poster:i,title:t.name,wasmurl:c+\"movi.wasm\",fallback:\"native\",theme:\"dark\",themecolor:getComputedStyle(document.documentElement).getPropertyValue(\"--accent\").trim(),subtitlepicker:\"\",persist:\"volume muted speed audiolang subtitlelang\",persistkey:\"gdi\"};for(const[y,u]of Object.entries(M))(u||y===\"controls\"||y===\"playsinline\"||y===\"subtitlepicker\")&&f.setAttribute(y,u);const L=(navigator.language||\"en\").slice(0,2).toLowerCase();f.innerHTML=G(r,r.findIndex(y=>!y.lang||y.lang.startsWith(L))),B(f,w),f.setAttribute(\"src\",n),e.replaceChildren(f),ee(()=>{f.pause(),f.remove()})}else s===\"videojs\"?(e.innerHTML='<video id=\"vjs\" class=\"video-js vjs-big-play-centered\" controls preload=\"metadata\"'+(i?' poster=\"'+l(i)+'\"':\"\")+'><source src=\"'+l(n)+'\" type=\"'+(o?\"application/x-mpegURL\":l(g))+'\">'+G(r)+\"</video>\"+b(m)+k,de(\"https://vjs.zencdn.net/\"+j.videojs_version+\"/video-js.css\"),S(\"https://vjs.zencdn.net/\"+j.videojs_version+\"/video.min.js\").then(()=>{const c=window.videojs(\"vjs\",{playbackRates:[.5,.75,1,1.25,1.5,2],controlBar:{pictureInPictureToggle:!0}});ee(()=>c.dispose()),c.ready(()=>B(c.tech(!0).el(),w))})):s===\"dplayer\"?(e.innerHTML='<div id=\"dplayer\"></div>'+b(m)+k,de(\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.css\"),(o?v():Promise.resolve()).then(()=>S(\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.js\")).then(()=>{const c=new window.DPlayer({container:d(\"#dplayer\"),screenshot:!0,hotkey:!0,playbackSpeed:[.5,.75,1,1.25,1.5,2],theme:getComputedStyle(document.documentElement).getPropertyValue(\"--accent\").trim()||void 0,video:{url:n,pic:i,type:o?\"hls\":\"auto\"},subtitle:r[0]?{url:r[0].vtt,type:\"webvtt\",fontSize:\"24px\"}:void 0});ee(()=>c.destroy()),B(c.video,w)})):s===\"jwplayer\"?(e.innerHTML='<div id=\"jw\"></div>'+b(m)+k,S(\"https://ssl.p.jwpcdn.com/player/v/\"+j.jwplayer_version+\"/jwplayer.js\").then(()=>window.jwplayer(\"jw\").setup({file:n,type:o?\"hls\":\"mp4\",image:i,width:\"100%\",aspectratio:\"16:9\",title:t.name,playbackRateControls:!0,tracks:m.filter(c=>c.type!==\"ass\").map((c,f)=>({file:c.url,label:c.name,kind:\"captions\",default:f===0}))}))):s===\"native\"?(e.innerHTML=K(\"video\",r)+b(m)+k,B(d(\"#video\"),w)):(e.innerHTML=K(\"plyr\",r)+b(m)+k,B(d(\"#plyr\"),w),de(\"https://cdn.plyr.io/\"+j.plyr_io_version+\"/plyr.css\"),S(\"https://cdn.plyr.io/\"+j.plyr_io_version+\"/plyr.polyfilled.js\").then(()=>{a===$&&ee((c=>()=>c.destroy())(new window.Plyr(\"#plyr\",{keyboard:{focused:!0,global:!0},settings:[\"captions\",\"quality\",\"speed\",\"loop\"],controls:[\"play-large\",\"rewind\",\"play\",\"fast-forward\",\"progress\",\"current-time\",\"duration\",\"mute\",\"volume\",\"captions\",\"settings\",\"pip\",\"airplay\",\"fullscreen\"],captions:{active:r.length>0,update:!0,language:\"auto\"},speed:{selected:1,options:[.5,.75,1,1.25,1.5,2]}})))}).catch(()=>{}))}async function ct(e,t,n,a){const i=p.audioposter?`<img src=\"${l(p.audioposter)}\" alt=\"\">`:h(\"audio\");e.innerHTML=`<div class=\"audio\">\n  <div class=\"audio-cover\">${i}</div>\n  <div class=\"audio-main\">\n    <div class=\"audio-name\" id=\"audio-name\">${l(t.name)}</div>\n    <audio id=\"audio\" controls preload=\"metadata\" src=\"${l(n)}\"></audio>\n  </div>\n</div><ol class=\"playlist\" id=\"playlist\" hidden></ol>`;const o=d(\"#audio\");let s=[];try{s=await se(\"audio\")}catch{return}if(a!==$||s.length<2)return;let g=s.findIndex(m=>m.name===t.name);const w=d(\"#playlist\"),v=()=>{w.innerHTML=s.map((m,b)=>`<li class=\"${b===g?\"active\":\"\"}\" data-i=\"${b}\">${h(b===g?\"play\":\"audio\",\"sm\")}<span>${l(m.name)}</span><span class=\"muted\">${l(z(m.size))}</span></li>`).join(\"\")},k=m=>{g=m,o.src=J(s[m].link),d(\"#audio-name\").textContent=s[m].name,history.replaceState(null,\"\",s[m].href),F(s[m].name),o.play().catch(()=>{}),v()};w.hidden=!1,v(),w.addEventListener(\"click\",m=>{const b=m.target.closest(\"li\");b&&k(+b.dataset.i)}),o.addEventListener(\"ended\",()=>{g<s.length-1&&k(g+1)})}async function dt(e,t,n,a){e.classList.add(\"media\"),e.innerHTML=`<figure class=\"image-view\">\n  <button class=\"nav-btn prev\" hidden title=\"Previous (\\u2190)\">${h(\"left\")}</button>\n  <img id=\"img\" src=\"${l(n)}&inline=true\" alt=\"${l(t.name)}\">\n  <button class=\"nav-btn next\" hidden title=\"Next (\\u2192)\">${h(\"right\")}</button>\n</figure>`,d(\"#img\").addEventListener(\"click\",v=>v.target.classList.toggle(\"zoom\"));let i=[];try{i=await se(\"image\")}catch{return}if(a!==$||i.length<2)return;const o=i.findIndex(v=>v.name===t.name),s=i[o-1],g=i[o+1];if(s){const v=d(\".nav-btn.prev\");v.hidden=!1,v.onclick=()=>H(s.href,!0)}if(g){const v=d(\".nav-btn.next\");v.hidden=!1,v.onclick=()=>H(g.href,!0)}const w=v=>{if(a!==$)return document.removeEventListener(\"keydown\",w);/INPUT|TEXTAREA/.test(document.activeElement?.tagName)||(v.key===\"ArrowLeft\"&&s&&H(s.href,!0),v.key===\"ArrowRight\"&&g&&H(g.href,!0))};document.addEventListener(\"keydown\",w),[s,g].forEach(v=>{v&&(new Image().src=J(v.link)+\"&inline=true\")})}function pt(e,t,n){e.classList.add(\"media\"),e.innerHTML=`<iframe class=\"pdf\" src=\"${l(n)}&inline=true\" title=\"${l(t.name)}\"></iframe>`}async function mt(e,t,n,a){if((+t.size||0)>2*1024*1024){e.innerHTML=O(\"code\",\"File too large to preview\",\"Files over 2 MB must be downloaded.\");return}e.innerHTML='<div class=\"spinner\"></div>';try{const o=await fetch(ce(t.link));if(!o.ok)throw new Error(\"Could not load the file (\"+o.status+\")\");const s=await o.text();if(a!==$)return;const g=N(t);if(g===\"md\"||g===\"markdown\")e.innerHTML='<div class=\"markdown\" id=\"md\"></div>',await ze(d(\"#md\"),s);else{const w=s.replace(/\\r\\n?/g,`\n`).replace(/\\n$/,\"\").split(`\n`);e.innerHTML=`<pre class=\"code\"><code>${w.map(v=>`<span class=\"ln\">${l(v)||\" \"}</span>`).join(\"\")}</code></pre>`}}catch(o){a===$&&(e.innerHTML=Y(o))}}const Q={entries:[],mount(){const e=document.createElement(\"details\");e.className=\"debug\",e.innerHTML=`<summary>${h(\"bug\",\"sm\")}Debug <span class=\"badge\" id=\"dbg-n\">0</span></summary><div id=\"dbg-log\"></div>`,document.body.appendChild(e);const t=window.fetch.bind(window);window.fetch=async(n,a)=>{const i=typeof n==\"string\"?n:n.url,o=performance.now();try{const s=await t(n,a);return Q.add(s.ok?\"ok\":\"err\",`${a?.method||\"GET\"} ${i} \\u2192 ${s.status} (${Math.round(performance.now()-o)} ms)`),s}catch(s){throw Q.add(\"err\",`${i} failed: ${s.message}`),s}},window.addEventListener(\"error\",n=>Q.add(\"err\",n.message)),window.addEventListener(\"unhandledrejection\",n=>Q.add(\"err\",String(n.reason)))},add(e,t){this.entries.push(`<div class=\"dbg ${e}\"><time>${new Date().toLocaleTimeString()}</time>${l(t)}</div>`);const n=d(\"#dbg-log\");n&&(n.innerHTML=this.entries.slice(-200).join(\"\"),n.scrollTop=n.scrollHeight);const a=d(\"#dbg-n\");a&&(a.textContent=this.entries.length)}},ut=document.getElementById(\"app\"),_e=[];function ee(e){_e.push(e)}function te(){for($++;_e.length;)try{_e.pop()()}catch{}_=Ie(),ve(),R(!1),Xe();const e={home:De,list:Ye,search:Qe,file:tt};try{(e[_.page]||De)()}catch(t){A().innerHTML=Y(t)}}function Ue(){Je(),te()}document.readyState===\"loading\"?document.addEventListener(\"DOMContentLoaded\",Ue):Ue()})();\n","css":":root{--accent: #6366f1;--radius: 14px;--radius-sm: 10px;--font: ui-sans-serif, system-ui, -apple-system, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif;--mono: ui-monospace, SFMono-Regular, Menlo, Consolas, \"Liberation Mono\", monospace;--ease: cubic-bezier(.2, .8, .2, 1);--bg: #f6f7fb;--bg-grad: radial-gradient(1200px 600px at 10% -10%, color-mix(in srgb, var(--accent) 10%, transparent), transparent 60%);--surface: #ffffff;--surface-2: #f1f3f8;--surface-hover: #f3f4fa;--border: #e4e7ef;--text: #111827;--muted: #6b7280;--shadow: 0 1px 2px rgba(16, 24, 40, .04), 0 4px 16px rgba(16, 24, 40, .06);--shadow-lg: 0 12px 40px rgba(16, 24, 40, .16);--topbar: rgba(255, 255, 255, .78);--accent-soft: color-mix(in srgb, var(--accent) 12%, transparent);--accent-text: color-mix(in srgb, var(--accent) 80%, #000);color-scheme:light}:root[data-theme=dark]{--bg: #0b0d12;--bg-grad: radial-gradient(1200px 600px at 10% -10%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 60%);--surface: #12151c;--surface-2: #181c25;--surface-hover: #1a1f2a;--border: #242a36;--text: #e8eaf0;--muted: #8b93a7;--shadow: 0 1px 2px rgba(0, 0, 0, .3), 0 4px 16px rgba(0, 0, 0, .25);--shadow-lg: 0 16px 48px rgba(0, 0, 0, .5);--topbar: rgba(11, 13, 18, .72);--accent-soft: color-mix(in srgb, var(--accent) 20%, transparent);--accent-text: color-mix(in srgb, var(--accent) 70%, #fff);color-scheme:dark}*,*:before,*:after{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;min-height:100vh;display:flex;flex-direction:column;font:14px/1.5 var(--font);color:var(--text);background:var(--bg-grad),var(--bg);background-attachment:fixed;-webkit-font-smoothing:antialiased}#app{display:contents}a{color:inherit;text-decoration:none}button,input,select{font:inherit;color:inherit}h1,h2,h3{margin:0;letter-spacing:-.01em}[hidden]{display:none!important}.muted{color:var(--muted)}.container{width:100%;max-width:1180px;margin:0 auto;padding:0 20px}main.container{flex:1;padding-top:20px;padding-bottom:40px}::selection{background:var(--accent-soft)}.i{width:18px;height:18px;flex:none}.i.sm{width:15px;height:15px}.t-folder{color:#f59e0b}.t-folder path{fill:color-mix(in srgb,#f59e0b 22%,transparent)}.t-video{color:#ef4444}.t-audio{color:#ec4899}.t-image{color:#10b981}.t-pdf{color:#dc2626}.t-archive{color:#a16207}.t-code{color:#0ea5e9}.t-sheet{color:#16a34a}.t-slides{color:#ea580c}.t-text,.t-gdoc{color:#3b82f6}.t-file{color:var(--muted)}.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--text);font-weight:500;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s,transform .1s,box-shadow .15s}.btn:hover{background:var(--surface-hover)}.btn:active{transform:translateY(1px)}.btn:focus-visible,.input:focus-visible,.check:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.btn:disabled{opacity:.6;cursor:progress}.btn-primary{background:var(--accent);border-color:transparent;color:#fff;box-shadow:0 4px 14px color-mix(in srgb,var(--accent) 35%,transparent)}.btn-primary:hover{background:color-mix(in srgb,var(--accent) 88%,#000)}.btn-ghost{background:transparent;border-color:transparent}.btn-ghost:hover{background:var(--surface-2)}.btn-ghost.active{background:var(--accent-soft);color:var(--accent-text)}.btn-icon{width:36px;padding:0}.btn-sm{height:32px;padding:0 10px;font-size:13px}.btn-sm.btn-icon{width:32px}.btn-block{width:100%}.input,.field input{width:100%;height:40px;padding:0 12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);outline:none;transition:border-color .15s,box-shadow .15s}.input:focus,.field input:focus{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}.check{width:16px;height:16px;margin:0;accent-color:var(--accent);cursor:pointer}kbd{font:500 11px var(--mono);padding:2px 6px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);color:var(--muted)}.topbar{position:relative;z-index:30;background:var(--topbar);border-bottom:1px solid var(--border);backdrop-filter:saturate(180%) blur(14px);-webkit-backdrop-filter:saturate(180%) blur(14px)}body.fixed-header .topbar{position:sticky;top:0}.topbar-inner{max-width:1180px;margin:0 auto;height:60px;padding:0 20px;display:flex;align-items:center;gap:12px}.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;min-width:0;flex:none}.brand-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}.brand-mark{width:30px;height:30px;border-radius:9px;flex:none;background:linear-gradient(135deg,var(--accent),color-mix(in srgb,var(--accent) 55%,#ec4899));box-shadow:0 4px 14px color-mix(in srgb,var(--accent) 40%,transparent);position:relative}.brand-mark:after{content:\"\";position:absolute;inset:8px 7px;border-radius:3px;background:#fffffff2;clip-path:polygon(0 0,40% 0,52% 18%,100% 18%,100% 100%,0 100%)}.search{flex:1;max-width:520px;margin-left:auto;position:relative;display:flex;align-items:center;height:40px;padding:0 10px 0 12px;gap:8px;border:1px solid var(--border);border-radius:12px;background:var(--surface-2);transition:border-color .15s,box-shadow .15s,background .15s}.search:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft);background:var(--surface)}.search>.i{color:var(--muted)}.search input{flex:1;min-width:0;border:0;outline:0;background:transparent;height:100%}.search input::-webkit-search-cancel-button{display:none}.search:focus-within kbd{display:none}.top-actions{display:flex;align-items:center;gap:4px}.drive-btn{max-width:240px}.drive-name{overflow:hidden;text-overflow:ellipsis}.progress{position:absolute;left:0;bottom:-1px;height:2px;width:0;background:var(--accent);opacity:0;transition:opacity .3s}.progress.on{opacity:1;width:100%;animation:progress 1.2s var(--ease) infinite}@keyframes progress{0%{transform:scaleX(0);transform-origin:left}50%{transform:scaleX(1);transform-origin:left}51%{transform-origin:right}to{transform:scaleX(0);transform-origin:right}}.menu{position:relative}.menu-pop{position:absolute;top:calc(100% + 6px);left:0;min-width:220px;max-height:60vh;overflow:auto;padding:6px;border:1px solid var(--border);border-radius:12px;background:var(--surface);box-shadow:var(--shadow-lg);opacity:0;transform:translateY(-4px) scale(.98);pointer-events:none;transition:opacity .15s,transform .15s var(--ease);z-index:40}.menu-pop.right{left:auto;right:0}.menu.open .menu-pop{opacity:1;transform:none;pointer-events:auto}.menu-item{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;white-space:nowrap}.menu-item:hover{background:var(--surface-2)}.menu-item.active{background:var(--accent-soft);color:var(--accent-text)}.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow)}.crumbs{display:flex;align-items:center;flex-wrap:wrap;gap:2px;margin-bottom:14px;font-size:13.5px}.crumb{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:8px;color:var(--muted);max-width:260px}.crumb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}a.crumb:hover{background:var(--surface-2);color:var(--text)}.crumb.current{color:var(--text);font-weight:600}.crumbs .sep{width:14px;height:14px;color:var(--muted);opacity:.6}.hero{padding:40px 0 26px}.hero h1{font-size:clamp(26px,4vw,38px);font-weight:800;letter-spacing:-.02em}.hero p{margin:6px 0 0}.drive-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.drive-card{display:flex;align-items:center;gap:14px;padding:18px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow);transition:transform .18s var(--ease),border-color .18s,box-shadow .18s}.drive-card:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--accent) 45%,var(--border));box-shadow:var(--shadow-lg)}.drive-card-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:var(--accent-soft);color:var(--accent-text)}.drive-card-icon .i{width:22px;height:22px}.drive-card-name{flex:1;font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.drive-card .chev{color:var(--muted);transition:transform .18s}.drive-card:hover .chev{transform:translate(3px);color:var(--accent)}.page-head{margin:6px 0 16px}.page-head h1{font-size:22px;font-weight:700}.toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}.toolbar-right{display:flex;align-items:center;gap:8px}.filter{display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;flex:1;max-width:320px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.filter:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}.filter .i{color:var(--muted)}.filter input{border:0;outline:0;background:transparent;flex:1;min-width:0}.count{font-size:13px;white-space:nowrap}.select{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 4px 0 10px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--muted)}.select select{border:0;background:transparent;outline:0;height:100%;color:var(--text);cursor:pointer;padding-right:4px}.select select option{background:var(--surface)}.segmented{display:inline-flex;padding:2px;gap:2px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.segmented .btn{height:30px;width:32px;border-radius:7px}.listing{overflow:hidden}.list-head,.row{display:grid;grid-template-columns:22px minmax(0,1fr) 100px 130px 84px;align-items:center;gap:12px;padding:0 14px}.list-head{height:40px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);border-bottom:1px solid var(--border);background:var(--surface-2)}.row{min-height:50px;border-bottom:1px solid var(--border);transition:background .12s}.row:last-child{border-bottom:0}.row:hover{background:var(--surface-hover)}.row.selected{background:var(--accent-soft)}.row-name{display:flex;align-items:center;gap:12px;min-width:0;padding:12px 0;font-weight:500}.row-name span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row-name:hover span{color:var(--accent-text)}.row-name .i{width:20px;height:20px}.col-size,.col-date{font-size:13px;white-space:nowrap}.col-size{text-align:right}.row-acts{display:flex;justify-content:flex-end;gap:2px;opacity:0;transition:opacity .12s}.row:hover .row-acts,.row:focus-within .row-acts{opacity:1}.act{width:32px;height:32px;color:var(--muted)}.act:hover{color:var(--text)}.listing.grid #items{display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:12px;padding:14px}.listing.grid{background:transparent;border:0;box-shadow:none}.listing.grid #items{padding:0}.tile{position:relative;display:flex;flex-direction:column;overflow:hidden;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow);transition:transform .18s var(--ease),box-shadow .18s,border-color .18s}.tile:hover{transform:translateY(-2px);box-shadow:var(--shadow-lg)}.tile.selected{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}.tile-media{position:relative;display:grid;place-items:center;aspect-ratio:4 / 3;background:var(--surface-2);overflow:hidden}.tile-media>.i{width:42px;height:42px;opacity:.9}.tile-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tile-play{position:absolute;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:#0000008c;color:#fff}.tile-play .i{width:16px;height:16px;fill:#fff}.tile-body{display:grid;grid-template-columns:minmax(0,1fr);gap:2px;padding:10px 12px 12px}.tile-name{font-weight:600;font-size:13.5px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere;min-height:2.7em}.tile.folder{flex-direction:row;align-items:center}.tile.folder .tile-media{aspect-ratio:auto;width:56px;height:56px;margin:12px 0 12px 12px;border-radius:12px;flex:none}.tile.folder .tile-media>.i{width:26px;height:26px}.tile.folder .tile-body{flex:1;min-width:0;padding:12px}.tile.folder .tile-name{min-height:0}.tile-meta{font-size:12px;color:var(--muted);min-height:18px}.tile-acts{position:absolute;top:8px;right:8px;display:flex;gap:4px;opacity:0;transition:opacity .15s}.tile:hover .tile-acts,.tile:focus-within .tile-acts{opacity:1}.tile-acts .act{background:var(--surface);box-shadow:var(--shadow);color:var(--text)}.tile .check{position:absolute;top:10px;left:10px;z-index:2;width:18px;height:18px;opacity:0;transition:opacity .15s}.tile:hover .check,.tile .check:checked,.tile .check:focus-visible{opacity:1}.empty{display:flex;flex-direction:column;align-items:center;text-align:center;padding:56px 20px;gap:8px;color:var(--muted);grid-column:1 / -1}.empty .i{width:40px;height:40px;opacity:.6;margin-bottom:6px}.empty h3{color:var(--text);font-size:16px}.empty p{margin:0 0 8px;max-width:420px}.skeleton{display:contents}.sk-row{display:grid;grid-template-columns:22px 1fr 100px 130px;gap:12px;align-items:center;height:50px;padding:0 14px;border-bottom:1px solid var(--border)}.sk-row span{height:12px;border-radius:6px;background:linear-gradient(90deg,var(--surface-2),var(--surface-hover),var(--surface-2));background-size:200% 100%;animation:shimmer 1.2s linear infinite}.sk-row span:first-child{width:20px;height:20px}.listing.grid .sk-row{display:block;height:auto;aspect-ratio:4 / 3.6;border:1px solid var(--border);border-radius:var(--radius);padding:0;overflow:hidden}.listing.grid .sk-row span{display:block;height:100%;width:100%;border-radius:0}.listing.grid .sk-row span+span{display:none}@keyframes shimmer{to{background-position:-200% 0}}.spinner{width:28px;height:28px;margin:48px auto;border-radius:50%;border:3px solid var(--border);border-top-color:var(--accent);animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}.password-form{display:flex;flex-direction:column;align-items:center;gap:12px;padding:48px 20px;max-width:340px;margin:0 auto;text-align:center}.password-form>.i{width:34px;height:34px;color:var(--accent)}.alert{padding:10px 12px;border-radius:var(--radius-sm);font-size:13.5px}.alert-error{background:color-mix(in srgb,#ef4444 12%,transparent);color:#ef4444;border:1px solid color-mix(in srgb,#ef4444 30%,transparent)}.markdown{padding:22px 26px;margin:0 0 14px;line-height:1.7;overflow-wrap:anywhere}#readme-md{margin:14px 0 0}.markdown>:first-child{margin-top:0}.markdown>:last-child{margin-bottom:0}.markdown h1,.markdown h2,.markdown h3{margin:1.2em 0 .5em}.markdown a{color:var(--accent-text);text-decoration:underline;text-underline-offset:2px}.markdown img{max-width:100%;border-radius:8px}.markdown code{font-family:var(--mono);font-size:.9em;padding:2px 6px;border-radius:6px;background:var(--surface-2)}.markdown pre{padding:14px;border-radius:10px;background:var(--surface-2);overflow:auto}.markdown pre code{padding:0;background:none}.markdown blockquote{margin:0;padding-left:14px;border-left:3px solid var(--border);color:var(--muted)}.markdown table{border-collapse:collapse}.markdown th,.markdown td{border:1px solid var(--border);padding:6px 10px}.viewer{overflow:hidden}.viewer-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 20px;border-bottom:1px solid var(--border);flex-wrap:wrap}.viewer-title{display:flex;align-items:center;gap:14px;min-width:0;flex:1 1 320px}.viewer-title>.i{width:36px;height:36px;padding:7px;border-radius:10px;background:var(--surface-2)}.viewer-title>div{min-width:0}.viewer-title h1{font-size:17px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.viewer-title p{margin:2px 0 0;font-size:13px}.viewer-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.viewer-body{padding:20px}.viewer-body.media{padding:0;background:#000}.viewer-body.media .hint{background:var(--surface);margin:0;padding:10px 16px;display:flex;gap:6px;align-items:center;font-size:13px}.video,.video-js,.art-box{display:block;width:100%;aspect-ratio:16 / 9;max-height:78vh;background:#000}.art-box{height:auto}.subs-bar{background:var(--surface);display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:10px 16px;font-size:13px;border-top:1px solid var(--border)}.subs-bar .chip{padding:2px 10px;border-radius:999px;background:var(--hover, rgba(127,127,127,.12))}.viewer .plyr{--plyr-color-main: var(--accent)}.image-view{position:relative;margin:0;display:grid;place-items:center;min-height:300px;background:repeating-conic-gradient(#0000 0 25%,#ffffff08 0 50%) 0 0 / 22px 22px,#0a0a0a}.image-view img{display:block;max-width:100%;max-height:78vh;object-fit:contain;cursor:zoom-in}.image-view img.zoom{max-height:none;cursor:zoom-out}.nav-btn{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;display:grid;place-items:center;background:#ffffff24;color:#fff;cursor:pointer;backdrop-filter:blur(6px);transition:background .15s}.nav-btn:hover{background:#ffffff47}.nav-btn.prev{left:14px}.nav-btn.next{right:14px}.pdf{display:block;width:100%;height:80vh;border:0;background:#fff}.code{margin:0;max-height:75vh;overflow:auto;font:13px/1.6 var(--mono);background:var(--surface-2);border-radius:10px;padding:14px 0;counter-reset:ln}.code .ln{display:block;padding:0 16px 0 0;white-space:pre}.code .ln:before{counter-increment:ln;content:counter(ln);display:inline-block;width:48px;padding-right:14px;margin-right:14px;text-align:right;color:var(--muted);opacity:.6;border-right:1px solid var(--border);user-select:none}.audio{display:flex;align-items:center;gap:20px}.audio-cover{width:120px;height:120px;flex:none;display:grid;place-items:center;border-radius:16px;overflow:hidden;background:linear-gradient(135deg,var(--accent),#ec4899);color:#fff;box-shadow:var(--shadow-lg)}.audio-cover .i{width:44px;height:44px}.audio-cover img{width:100%;height:100%;object-fit:cover}.audio-main{flex:1;min-width:0}.audio-name{font-weight:700;font-size:16px;margin-bottom:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.audio audio{width:100%}.playlist{list-style:none;margin:20px 0 0;padding:6px;border:1px solid var(--border);border-radius:var(--radius-sm);max-height:360px;overflow:auto}.playlist li{display:grid;grid-template-columns:18px 1fr auto;gap:10px;align-items:center;padding:8px 10px;border-radius:8px;cursor:pointer}.playlist li span:nth-child(2){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.playlist li:hover{background:var(--surface-2)}.playlist li.active{background:var(--accent-soft);color:var(--accent-text);font-weight:600}.selbar{position:fixed;left:50%;bottom:22px;transform:translate(-50%);z-index:50;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 16px;border:1px solid var(--border);border-radius:14px;background:var(--surface);box-shadow:var(--shadow-lg);animation:pop .2s var(--ease)}.selbar #sel-count{font-weight:600;font-size:13.5px}@keyframes pop{0%{opacity:0;transform:translate(-50%,8px)}}#toasts{position:fixed;right:20px;bottom:20px;z-index:60;display:flex;flex-direction:column;gap:8px}.toast{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:var(--text);color:var(--bg);font-weight:500;box-shadow:var(--shadow-lg);animation:toast-in .25s var(--ease)}.toast.ok .i{color:#22c55e}.toast.error .i{color:#ef4444}.toast.out{opacity:0;transform:translateY(6px);transition:.25s}@keyframes toast-in{0%{opacity:0;transform:translateY(8px)}}.quota{margin:0 0 20px;font-size:12.5px;color:var(--muted)}.quota-bar{height:6px;margin-top:6px;border-radius:6px;background:var(--surface-2);overflow:hidden}.quota-bar span{display:block;height:100%;background:var(--accent);border-radius:inherit;transition:width .5s var(--ease)}.quota.warn .quota-bar span{background:#ef4444}.footer{border-top:1px solid var(--border);font-size:13px;color:var(--muted)}body.fixed-footer .footer{position:sticky;bottom:0;background:var(--topbar);backdrop-filter:blur(14px)}.footer-inner{display:flex;justify-content:space-between;gap:12px;padding-top:18px;padding-bottom:18px;flex-wrap:wrap}.footer a:hover{color:var(--text)}.debug{position:fixed;left:16px;bottom:16px;z-index:55;max-width:min(640px,calc(100vw - 32px));background:#0d1117;color:#c9d1d9;border:1px solid #30363d;border-radius:12px;font:12px var(--mono);box-shadow:var(--shadow-lg)}.debug summary{display:flex;align-items:center;gap:8px;padding:8px 12px;cursor:pointer;list-style:none}.debug .badge{background:#1f6feb;color:#fff;border-radius:10px;padding:0 7px}#dbg-log{max-height:280px;overflow:auto;padding:0 12px 10px}.dbg{padding:3px 0;border-top:1px solid #21262d;word-break:break-all}.dbg time{color:#6e7681;margin-right:8px}.dbg.err{color:#ff7b72}.dbg.ok{color:#7ee787}body.auth{display:grid;place-items:center;padding:24px}.auth-card{width:100%;max-width:380px;padding:32px 28px;background:var(--surface);border:1px solid var(--border);border-radius:20px;box-shadow:var(--shadow-lg);display:flex;flex-direction:column;gap:16px}.auth-card.center{text-align:center;align-items:center}.auth-card h1{font-size:20px}.auth-card.setup{max-width:480px}.auth-card.setup ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}.auth-card.setup ul span{display:block;font-size:13px}.auth-card.setup code{font-weight:600}.auth-card.setup ol{margin:0;padding-left:20px;font-size:14px;line-height:1.7}.auth-card p{margin:0}.auth-brand{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}.auth-brand .brand-mark{width:44px;height:44px;border-radius:13px}.auth-brand .brand-mark:after{inset:12px 10px}.auth-brand p{color:var(--muted)}.stack{display:flex;flex-direction:column;gap:12px}.field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:500}.divider{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12px}.divider:before,.divider:after{content:\"\";flex:1;height:1px;background:var(--border)}@media(max-width:860px){.list-head,.row{grid-template-columns:22px minmax(0,1fr) 80px 72px}.col-date{display:none}.row-acts{opacity:1}.row-acts .act:not([data-act]){display:none}.drive-btn .drive-name,.search kbd{display:none}}@media(max-width:600px){.container,.topbar-inner{padding-left:12px;padding-right:12px}.brand-name{display:none}.list-head,.row{grid-template-columns:22px minmax(0,1fr) 40px;gap:8px}.list-head .col-size,.row .col-size{display:none}.toolbar .filter{max-width:none;flex-basis:100%}.toolbar-right{width:100%;justify-content:space-between}.count{display:none}.listing.grid #items{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.tile-acts{opacity:1}.viewer-head{padding:14px}.viewer-actions{width:100%}.viewer-actions .btn-primary{flex:1}.audio{flex-direction:column;text-align:center}.pdf{height:70vh}}@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01ms!important;transition-duration:.01ms!important}}\n"}; // embedded UI, built 2026-12-30
const dev_mode = env('GDI_ENV', environment) !== 'production';

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const BATCH_API = 'https://www.googleapis.com/batch/drive/v3';
const LOCK_TTL = 60 * 1000; // how long a folder's .password check is remembered
const NODE_TTL = 5 * 60 * 1000; // how long a folder's place in the tree is remembered
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const LIST_FIELDS = 'nextPageToken, files(id, name, mimeType, size, modifiedTime, driveId, fileExtension, hasThumbnail)';
const SEARCH_FIELDS = LIST_FIELDS.replace('driveId', 'driveId, parents');
const NODE_FIELDS = 'id, name, mimeType, driveId, parents';
const ITEM_FIELDS = 'id, name, mimeType, size, modifiedTime, createdTime, driveId, fileExtension, parents, hasThumbnail';
const HIDDEN_MIME = ['application/vnd.google-apps.shortcut', 'application/vnd.google-apps.form', 'application/vnd.google-apps.site'];
const PASSWORD_FILE = '.password';
const isPasswordFile = f => String(f?.name).trim().toLowerCase() === PASSWORD_FILE;
const PREVIEW_MAX = 2 * 1024 * 1024; // largest text file the UI previews; keep in step with previewText() in app.js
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
// KV / D1 bindings, with a clear error in the logs when one is needed but not set up.
function binding(name, type) {
  if (!bindings[name]) throw new Error(`This config needs a ${type} binding named "${name}". Add it in the Worker's settings or wrangler.toml.`);
  return bindings[name];
}
const usersKV = () => binding('ENV', 'KV');
const usersDB = () => binding('DB', 'D1');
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
      // Uses every configured credential, so all isolates agree even when each picked a different service account.
      const accounts = serviceaccounts.length ? serviceaccounts : authConfig.service_account_json || '';
      const perDrive = authConfig.roots.flatMap(r => [r.client_secret, r.refresh_token, r.service_account_json && JSON.stringify(r.service_account_json)]).filter(Boolean);
      if (!authConfig.client_secret && !authConfig.refresh_token && !accounts && !perDrive.length) {
        throw new Error('Encryption keys are missing. Set crypto_base_key and hmac_base_key (npm run keys).');
      }
      const seed = [label, authConfig.client_secret, authConfig.refresh_token, JSON.stringify(accounts), ...perDrive].join('|');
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

// Signed download link. The token carries file id, drive, expiry, the site it was issued on and
// (optionally) the client IP. `visitor` is { ip, host }.
async function generateLink(file_id, drive_order, visitor) {
  const payload = { i: file_id, d: drive_order, e: Date.now() + 86400000 * authConfig.file_link_expiry, h: visitor.host };
  if (authConfig.enable_ip_lock && visitor.ip) payload.p = visitor.ip;
  return '/download.aspx?t=' + (await seal(JSON.stringify(payload)));
}

// ---------------------------------------------------------------------------
// Sessions: cookie = sealed {u: username, e: expiry, n: nonce}
// ---------------------------------------------------------------------------
async function createSession(username, user_ip) {
  const nonce = b64url(crypto.getRandomValues(new Uint8Array(12)));
  const exp = Date.now() + 86400000 * authConfig.login_days;
  const token = await seal(JSON.stringify({ u: username, e: exp, n: nonce }));
  if (authConfig.single_session) await usersKV().put(username + '_session', nonce);
  if (authConfig.ip_changed_action && user_ip) await usersKV().put(username + '_ip', user_ip);
  return `session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${86400 * authConfig.login_days}`;
}

// Returns { user } on success or { error } describing why the session is not valid.
async function readSession(request, user_ip) {
  const token = getCookie(request, 'session');
  if (!token) return { error: null };
  let s;
  try { s = JSON.parse(await unseal(token)); } catch (_) { return { error: 'Invalid session' }; }
  if (!s || !s.u || !(s.e > Date.now())) return { error: 'Session expired' };
  if (authConfig.single_session && (await usersKV().get(s.u + '_session')) !== s.n) return { error: 'Signed in somewhere else' };
  if (authConfig.ip_changed_action && user_ip && (await usersKV().get(s.u + '_ip')) !== user_ip) return { error: 'IP changed, please sign in again' };
  if (!(await findUser(s.u))) return { error: 'Account not found' };
  return { user: s.u };
}

async function findUser(username) {
  if (!username) return null;
  const db = String(authConfig.login_database).toLowerCase();
  if (db === 'kv') {
    // createSession() keeps "<user>_session" and "<user>_ip" in the same namespace; those are not accounts.
    if (/_(session|ip)$/.test(username)) return null;
    const pw = await usersKV().get(username);
    return pw === null ? null : { username, password: pw };
  }
  if (db === 'd1') {
    const row = await usersDB().prepare('SELECT username, password FROM users WHERE username = ?').bind(username).first();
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
    this.nodes = new Map(); // folder id -> { node, t }, used to walk up to a root
    this.locks = new Map(); // folder id -> { file, t }, file is the id of its .password or null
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

  // For access checks: an API error must stop the request, never read as "nothing there".
  async apiStrict(path, params) {
    const res = await this.api(path, params);
    if (!res.ok) throw new Error('Google Drive error ' + res.status);
    return res.json();
  }

  async apiJSON(path, params) {
    const res = await this.api(path, params);
    if (!res.ok) return null;
    return res.json();
  }

  findItemById(id) {
    return this.apiJSON('/files/' + encodeURIComponent(id), { fields: ITEM_FIELDS, supportsAllDrives: true });
  }

  // The configured root's id, with the "root" alias resolved to the real My Drive id.
  async rootId() {
    if (this.root.id !== 'root') return this.root.id;
    if (!this._realRoot) this._realRoot = (await this.apiStrict('/files/root', { fields: 'id' })).id;
    return this._realRoot;
  }

  async findPathId(path) {
    return (await this.folderIds(path))?.pop() || null;
  }

  // Resolve "/a/b/" to its folder ids [root, a, b], caching each level. Null when it does not exist.
  async folderIds(path) {
    let cur = '/';
    let id = this.paths.get('/');
    const ids = [id];
    for (const name of path.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean)) {
      cur += name + '/';
      if (!this.paths.has(cur)) {
        const r = await this.apiStrict('/files', {
          q: `'${qEsc(id)}' in parents and mimeType = '${FOLDER_MIME}' and name = '${qEsc(decodeURIComponent(name))}' and trashed = false`,
          fields: 'files(id)', includeItemsFromAllDrives: true, supportsAllDrives: true, pageSize: 1,
        });
        const found = r?.files?.[0]?.id || null;
        if (!found) return null; // do not cache misses: the folder may be created later
        this.paths.set(cur, found);
      }
      id = this.paths.get(cur);
      ids.push(id);
    }
    return ids;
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
    if (isPasswordFile(file)) return null;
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

  // Which of these folders contain a .password file? Returns Map(folder id -> password file id).
  async lockFiles(ids) {
    const old = Date.now() - LOCK_TTL;
    const missing = [...new Set(ids)].filter(id => !(this.locks.get(id)?.t > old));
    for (let i = 0; i < missing.length; i += 40) {
      const chunk = missing.slice(i, i + 40);
      const found = new Map();
      let pageToken;
      do {
        const r = await this.apiStrict('/files', {
          q: `name = '${PASSWORD_FILE}' and trashed = false and (${chunk.map(id => `'${qEsc(id)}' in parents`).join(' or ')})`,
          fields: 'nextPageToken, files(id, parents)', pageSize: 100, pageToken, includeItemsFromAllDrives: true, supportsAllDrives: true,
        });
        for (const f of r.files || []) for (const p of f.parents || []) found.set(p, f.id);
        pageToken = r.nextPageToken;
      } while (pageToken);
      for (const id of chunk) this.locks.set(id, { file: found.get(id) || null, t: Date.now() });
    }
    return new Map(ids.filter(id => this.locks.get(id).file).map(id => [id, this.locks.get(id).file]));
  }

  // Checks a folder chain [root, ..., folder] against the supplied password. The nearest
  // .password file applies to everything below it. Returns the index of the locked folder, or -1.
  async lockedAt(ids, password) {
    if (!authConfig.enable_password_file_verify) return -1;
    if (ids[0] === 'root') ids = [await this.rootId(), ...ids.slice(1)];
    const files = await this.lockFiles(ids);
    for (let i = ids.length - 1; i >= 0; i--) {
      if (!files.has(ids[i])) continue;
      const res = await this.api('/files/' + files.get(ids[i]), { alt: 'media', supportsAllDrives: true });
      if (!res.ok) throw new Error('Could not read a folder password (' + res.status + ')');
      const pw = (await res.text()).trim();
      if (pw) return (await safeEqual(pw, String(password || ''))) ? -1 : i;
    }
    return -1;
  }

  // Load folders by id into this.nodes: one batch request per 100 folders, so checking a whole
  // page of search results stays well inside the Workers subrequest limit.
  async loadNodes(ids) {
    const old = Date.now() - NODE_TTL;
    const missing = [...new Set(ids)].filter(id => !(this.nodes.get(id)?.t > old));
    const params = query({ fields: NODE_FIELDS, supportsAllDrives: true });
    for (let i = 0; i < missing.length; i += 100) {
      const chunk = missing.slice(i, i + 100);
      const body = chunk.map(id => `--gdi\r\nContent-Type: application/http\r\n\r\nGET /drive/v3/files/${encodeURIComponent(id)}?${params}\r\n\r\n`).join('') + '--gdi--\r\n';
      const res = await fetchRetry(BATCH_API, { method: 'POST', headers: await this.headers({ 'Content-Type': 'multipart/mixed; boundary=gdi' }), body });
      if (!res.ok) throw new Error('Google Drive error ' + res.status);
      const boundary = (res.headers.get('Content-Type') || '').match(/boundary="?([^";]+)/)?.[1];
      if (!boundary) throw new Error('Unexpected Google Drive batch response');
      for (const part of (await res.text()).split('--' + boundary)) {
        if (!/^HTTP\/[\d.]+ 200/m.test(part)) continue; // unreadable folders stay unknown, so nothing below them is shown
        const node = JSON.parse(part.slice(part.indexOf('{'), part.lastIndexOf('}') + 1));
        this.nodes.set(node.id, { node, t: Date.now() });
      }
    }
  }

  // Place files in the configured roots by walking up their parents. For each item returns
  // { order, ids, names } (folder ids from the root down, names below the root), or null when
  // the item is not inside any root and so must not be shown.
  async locate(items, ownRootOnly = false) {
    const roots = new Map();
    for (const gd of ownRootOnly ? [this] : [this, ...drives().filter(d => d !== this)]) {
      try {
        const id = await gd.rootId();
        if (!roots.has(id)) roots.set(id, gd.order);
      } catch (_) { /* a drive we can't reach has nothing to show */ }
    }
    let level = items;
    for (let depth = 0; depth < 64 && level.length; depth++) {
      const ids = [...new Set(level.filter(f => !roots.has(f.id)).map(f => f.parents?.[0]).filter(p => p && !roots.has(p)))];
      await this.loadNodes(ids);
      level = ids.map(id => this.nodes.get(id)?.node).filter(Boolean);
    }
    return items.map(item => {
      const chain = [];
      let cur = item;
      for (let depth = 0; depth < 64 && cur; depth++) {
        const root = roots.has(cur.id) ? cur.id : cur.parents?.[0];
        if (root !== cur.id) chain.unshift(cur);
        if (roots.has(root)) {
          return { order: roots.get(root), ids: [root, ...chain.filter(f => f.mimeType === FOLDER_MIME).map(f => f.id)], names: chain.map(f => f.name) };
        }
        cur = this.nodes.get(root)?.node;
      }
      return null;
    });
  }

  // Keep only the search results a visitor may see, and tag each with the drive it is in.
  async visible(files) {
    const places = await this.locate(files, !authConfig.search_all_drives);
    const locked = authConfig.enable_password_file_verify ? await this.lockFiles(places.flatMap(p => p?.ids || [])) : new Map();
    return files.map((file, i) => ({ file, place: places[i] })).filter(({ place }) => place && !place.ids.some(id => locked.has(id)));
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
      fields: SEARCH_FIELDS, pageSize: authConfig.search_result_list_page_size, orderBy: 'folder, name',
      pageToken: page_token || undefined,
    });
    const r = await this.apiJSON('/files', params);
    return { nextPageToken: r?.nextPageToken || null, curPageIndex: page_index, data: { files: r?.files || [] } };
  }

  // Returns [path, driveOrder] for an item inside a configured root, or null.
  async findPathById(id) {
    const item = await this.findItemById(id);
    if (!item || isPasswordFile(item)) return null;
    const [place] = await this.locate([item]);
    if (!place) return null;
    const path = '/' + place.names.map(encodeURIComponent).join('/');
    return [place.names.length && item.mimeType === FOLDER_MIME ? path + '/' : path, place.order];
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
async function publicFile(file, gd, visitor, extra = {}) {
  // eslint-disable-next-line no-unused-vars -- driveId and parents are left out on purpose
  const { id, driveId, parents, ...rest } = file;
  const out = { ...rest, id: await seal(id + '|' + gd.order), ...extra };
  if (file.mimeType !== FOLDER_MIME) out.link = await generateLink(id, gd.order, visitor);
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
<meta name="robots" content="noindex,nofollow"><meta name="generator" content="Google Drive Index ${GDI_VERSION} (${GDI_BUILD})"><meta name="color-scheme" content="dark light">
<title>${escHtml(title)}</title><link rel="icon" href="${escHtml(uiConfig.favicon || DEFAULT_FAVICON)}">
${themeBoot()}<link rel="stylesheet" href="${assetUrl('css')}">`;
}

function shell(model = {}, extra = {}) {
  // Date at startup is frozen at 1970 in Workers, so resolve the year per request.
  const year = Number(uiConfig.copyright_year) > 1970 ? uiConfig.copyright_year : new Date().getFullYear();
  const boot = {
    ui: { ...uiConfig, copyright_year: year }, player: player_config, version: GDI_VERSION, build: GDI_BUILD, siteName: authConfig.siteName,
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
// First-time setup
// ---------------------------------------------------------------------------
// Settings that still have to be filled in before the site can work, as [name, what to enter].
function missingSettings() {
  const own = r => r.service_account || r.refresh_token;
  const missing = [];
  if (!authConfig.service_account && !authConfig.roots.every(own)) {
    if (!authConfig.client_id) missing.push(['CLIENT_ID', 'Your Google OAuth client ID']);
    if (!authConfig.client_secret) missing.push(['CLIENT_SECRET', 'Your Google OAuth client secret']);
    if (!authConfig.refresh_token) missing.push(['REFRESH_TOKEN', 'The refresh token for that client']);
  }
  // Never fall back to all of My Drive just because the placeholder was overlooked.
  // Only matters for sites set up through variables, not for a config written in this file.
  const viaVariables = !authConfig.service_account && (!authConfig.refresh_token || authConfig.refresh_token === bindings.REFRESH_TOKEN);
  if (viaVariables && bindings.DRIVE_ID === 'replace-me') missing.push(['DRIVE_ID', 'The ID of the folder or shared drive to list, or root for all of My Drive']);
  if (authConfig.enable_login && authConfig.login_database === 'Local' && authConfig.users_list.some(u => u.password === 'change-me')) {
    missing.push(['ADMIN_PASSWORD', 'A password for the user "admin"']);
  }
  return missing;
}

function setupPage(missing) {
  return htmlResponse(`${head('Finish setup')}</head><body class="auth"><main class="auth-card setup">
<h1>Almost there</h1>
<p class="muted">The site is deployed. Add these settings to connect it to Google Drive:</p>
<ul>${missing.map(([name, what]) => `<li><code>${name}</code><span class="muted">${escHtml(what)}</span></li>`).join('')}</ul>
<ol class="muted">
<li>Open your Worker in the Cloudflare dashboard.</li>
<li>Go to <b>Settings</b>, then <b>Variables and Secrets</b>.</li>
<li>Edit each one above, or add it as a secret if it isn't there, and select <b>Deploy</b>.</li>
<li>Reload this page.</li>
</ol>
<a class="btn btn-primary btn-block" href="https://dash.cloudflare.com/?to=/:account/workers-and-pages" target="_blank" rel="noopener">Open Cloudflare dashboard</a>
<a class="btn btn-block" href="https://github.com/Humanpredator/Google-Drive-Index#get-the-google-values" target="_blank" rel="noopener">Where do I get these values?</a>
</main></body></html>`, 503, { 'Cache-Control': 'no-store' });
}

// ---------------------------------------------------------------------------
// Downloads
// ---------------------------------------------------------------------------
// CORS headers for a download. With separate download domains, players on the site that issued
// the link (`site`) must be able to read the file; anyone else only when enable_cors_file_down is on.
function downloadCors(request, site) {
  let allow = authConfig.enable_cors_file_down ? '*' : '';
  const origin = request.headers.get('Origin');
  try { if (!allow && site && new URL(origin).hostname === site) allow = origin; } catch (_) { /* no usable Origin */ }
  return allow ? { 'Access-Control-Allow-Origin': allow, 'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges', Vary: 'Origin' } : {};
}

async function download(gd, id, request, inline, exportFmt, site) {
  const dlDomains = domains_for_dl.filter(Boolean);
  // With separate download domains this site only serves small previews (text, README.md, subtitles),
  // which the page has to read from its own origin.
  const elsewhere = uiConfig.second_domain_for_dl === true && dlDomains.length && !dlDomains.some(d => request.url.startsWith(d));
  const disabled = () => messagePage('Downloads disabled', 'Downloads are served from another domain. Use the download button on the file page.', 403);
  if (elsewhere && new URL(request.url).searchParams.get('preview') !== '1') return disabled();
  const file = await gd.findItemById(id);
  if (!file || isPasswordFile(file)) return messagePage('Not found', 'This file does not exist or is no longer shared.', 404);
  if (elsewhere && !(file.size && Number(file.size) <= PREVIEW_MAX)) return disabled();
  const cors = downloadCors(request, site);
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
  headers.delete('Access-Control-Allow-Origin');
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
const passwordNeeded = lock => json({ error: { code: 401, message: 'Password required', lock } });

// Was this request made from one of our own pages? `host` is the site a signed link was issued
// on, which differs from this one when downloads use a separate domain.
function fromThisSite(request, url, host) {
  if (request.headers.get('Sec-Fetch-Site') === 'same-origin') return true;
  try {
    const from = new URL(request.headers.get('Referer')).hostname;
    return from === url.hostname || from === host;
  } catch (_) {
    return false;
  }
}
const directLinkPage = url => messagePage('Direct link', 'Open this link from the site to continue.', 401, `<a class="btn btn-primary" href="${escHtml(url.href)}">Continue</a>`);

async function handleRequest(request) {
  const url = new URL(request.url);
  const path = url.pathname;
  const user_ip = request.headers.get('CF-Connecting-IP') || '';
  const visitor = { ip: user_ip, host: url.hostname };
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

  const missing = missingSettings();
  if (missing.length) {
    if (method === 'POST') return json({ ok: false, error: { code: 503, message: 'This site is not set up yet.' } }, 503);
    return setupPage(missing);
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
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...downloadCors(request, p.h), 'Access-Control-Allow-Headers': 'Range', 'Access-Control-Max-Age': '86400' } });
    if ((authConfig.direct_link_protection || gd.root.protect_file_link) && !fromThisSite(request, url, p.h)) return directLinkPage(url);
    if (url.searchParams.get('thumb') === '1') return thumbnail(gd, p.i, request);
    return download(gd, p.i, request, url.searchParams.get('inline') === 'true', url.searchParams.get('fmt'), p.h);
  }

  // ---- ID lookups: /?driveid=ID and /findpath?id=ID ----
  const lookupId = path === '/' ? url.searchParams.get('driveid') : path === '/findpath' ? url.searchParams.get('id') : null;
  if (lookupId) {
    const view = (url.searchParams.get('view') || 'false') === 'true';
    for (const gd of gdList) {
      const found = await gd.findPathById(lookupId).catch(() => null);
      if (found) return redirect(`/${found[1]}:${found[0]}${view ? '?a=view' : ''}`);
    }
    return messagePage('Not found', 'No file with that ID is shared here.', 404);
  }

  if (path === '/') return htmlResponse(shell({ page: 'home' }));
  if (path === '/fallback') return htmlResponse(shell({ page: 'fallback' }));

  if (authConfig.direct_link_protection && !fromThisSite(request, url)) return directLinkPage(url);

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
      // Drive searches the whole account, so drop anything outside the configured roots or in a locked folder.
      const found = await gd.visible(result.data.files);
      result.data.files = await Promise.all(found.map(({ file, place }) => publicFile(file, gd, visitor, { rootIdx: place.order })));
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
      const item = await fgd.findItemById(ref.id);
      const [place] = item && !isPasswordFile(item) ? await fgd.locate([item]) : [];
      if (!place) return json({ error: { message: 'File not found' } }, 404);
      if ((await fgd.lockedAt(place.ids, body.password)) >= 0) return passwordNeeded();
      if (body.type === 'folder') {
        const result = await fgd.listFolder(ref.id, body.page_token, Number(body.page_index) || 0);
        result.data.files = await Promise.all(result.data.files.map(f => publicFile(f, fgd, visitor)));
        return json(result);
      }
      return json(await publicFile(item, fgd, visitor));
    }
    if (command === 'quota' && method === 'GET') {
      const r = await gd.apiJSON('/about', { fields: 'storageQuota' });
      return r ? json(r) : json({ error: 'Failed to fetch quota' }, 502);
    }
    return redirect(`/${gd.order}:/`);
  }

  const filePath = rest;
  // Path of the password-protected folder this path is in, or null when it is open (or unlocked).
  const lockFor = async password => {
    if (!authConfig.enable_password_file_verify) return null;
    const folder = filePath.slice(0, filePath.lastIndexOf('/') + 1);
    const ids = await gd.folderIds(folder);
    const at = ids ? await gd.lockedAt(ids, password) : -1;
    return at < 0 ? null : '/' + folder.split('/').filter(Boolean).slice(0, at).map(s => s + '/').join('');
  };

  if (method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const lock = await lockFor(body.password);
    if (lock) return passwordNeeded(lock);
    if (filePath.endsWith('/')) {
      const result = await gd.listPath(filePath, body.page_token, Number(body.page_index) || 0);
      result.data.files = await Promise.all(result.data.files.map(f => publicFile(f, gd, visitor)));
      return json(result);
    }
    const file = await gd.getFile(filePath);
    if (!file) return json({ error: { message: 'File not found' } }, 404);
    return json(await publicFile(file, gd, visitor));
  }

  if (filePath.endsWith('/') || url.searchParams.has('a')) {
    return htmlResponse(shell({ page: filePath.endsWith('/') ? 'list' : 'file' }, { current: gd.order }));
  }

  // Direct path download, e.g. /0:/Movies/file.mp4
  if (gd.root.protect_file_link && !fromThisSite(request, url)) return directLinkPage(url);
  if (await lockFor()) return redirect(`${path}?a=view`); // the file page asks for the password
  const file = await gd.getFile(filePath);
  if (!file) return messagePage('Not found', 'This file does not exist.', 404);
  return download(gd, file.id, request, url.searchParams.get('inline') === 'true', url.searchParams.get('fmt'));
}

export default {
  async fetch(request) {
    try {
      return await handleRequest(request);
    } catch (err) {
      console.error(err && err.stack ? err.stack : err);
      const msg = dev_mode ? String(err && err.message) : 'Something went wrong. Please try again.';
      if (request.method === 'POST') return json({ error: { message: msg } }, 500);
      return messagePage('Server error', msg, 500);
    }
  },
};
