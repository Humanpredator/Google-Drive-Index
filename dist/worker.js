// Google Drive Index (GDI) v3.1.0 · build 34023b6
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
  "accent_color": "#2e90d1", // any CSS colour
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
const GDI_BUILD = '34023b6'; // short fingerprint of this code, set by the build script
const GDI_ASSETS = {"hash":"e2c0b81fb7","js":"(()=>{\"use strict\";const S=window.__GDI||{},m=S.ui||{},H=S.player||{},I=S.drives||[],d=(e,t=document)=>t.querySelector(e),B=(e,t=document)=>Array.from(t.querySelectorAll(e)),c=e=>String(e??\"\").replace(/[&<>\"']/g,t=>({\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"})[t]),nt=e=>new Promise(t=>setTimeout(t,e)),ue=e=>{try{return decodeURIComponent(e)}catch{return e}},se=(e,t)=>`${e.toLocaleString()} ${t}${e===1?\"\":\"s\"}`;function z(e){const t=Number(e);if(!isFinite(t)||t<0||e===void 0||e===null||e===\"\")return\"\";const n=[\"B\",\"KB\",\"MB\",\"GB\",\"TB\",\"PB\"];let a=0,i=t;for(;i>=1024&&a<n.length-1;)i/=1024,a++;return(a===0?i:i.toFixed(i<10?2:1))+\" \"+n[a]}const at=new Intl.DateTimeFormat(void 0,{year:\"numeric\",month:\"short\",day:\"numeric\"}),it=new Intl.DateTimeFormat(void 0,{dateStyle:\"medium\",timeStyle:\"short\"}),ke=(e,t)=>{if(!e)return\"\";const n=new Date(e);return isNaN(n)?\"\":(t?it:at).format(n)},R=e=>(m.second_domain_for_dl&&m.downloaddomain?m.downloaddomain:location.origin)+e,Le=e=>location.origin+e,Me=e=>Le(e)+\"&preview=1\";function C(e){return C.cache=C.cache||{},C.cache[e]||(C.cache[e]=new Promise((t,n)=>{const a=document.createElement(\"script\");a.src=e,a.async=!0,a.onload=t,a.onerror=()=>n(new Error(\"Failed to load \"+e)),document.head.appendChild(a)}))}function xe(e){if(d(`link[href=\"${e}\"]`))return;const t=document.createElement(\"link\");t.rel=\"stylesheet\",t.href=e,document.head.appendChild(t)}async function he(e,t=\"Link copied\"){try{await navigator.clipboard.writeText(e)}catch{const a=document.createElement(\"textarea\");a.value=e,a.style.position=\"fixed\",a.style.opacity=\"0\",document.body.appendChild(a),a.select(),document.execCommand(\"copy\"),a.remove()}Se(t)}const oe='<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/><path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/>',Ke={folder:'<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>',file:oe,text:oe+'<path d=\"M16 13H8M16 17H8M10 9H8\"/>',sheet:oe+'<path d=\"M8 13h8M8 17h8M12 11v8\"/>',slides:oe+'<rect x=\"8\" y=\"12\" width=\"8\" height=\"6\" rx=\"1\"/>',pdf:oe+'<path d=\"M9 15h1.5a1.5 1.5 0 0 0 0-3H9v6M15 12v6M15 12h2\"/>',image:'<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21\"/>',video:'<path d=\"m22 8-6 4 6 4V8Z\"/><rect width=\"14\" height=\"12\" x=\"2\" y=\"6\" rx=\"2\"/>',audio:'<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>',archive:'<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4\"/>',code:'<path d=\"m16 18 6-6-6-6M8 6l-6 6 6 6\"/>',drive:'<path d=\"M22 12H2\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/><path d=\"M6 16h.01M10 16h.01\"/>',search:'<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.3-4.3\"/>',download:'<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5M12 15V3\"/>',link:'<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>',right:'<path d=\"m9 18 6-6-6-6\"/>',left:'<path d=\"m15 18-6-6 6-6\"/>',down:'<path d=\"m6 9 6 6 6-6\"/>',sun:'<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/>',moon:'<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>',auto:'<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\"/><path d=\"M8 21h8M12 17v4\"/>',grid:'<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1.5\"/>',list:'<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>',logout:'<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><path d=\"m16 17 5-5-5-5M21 12H9\"/>',x:'<path d=\"M18 6 6 18M6 6l12 12\"/>',check:'<path d=\"M20 6 9 17l-5-5\"/>',copy:'<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>',external:'<path d=\"M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>',home:'<path d=\"m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/><path d=\"M9 22V12h6v10\"/>',alert:'<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 8v4M12 16h.01\"/>',lock:'<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>',sort:'<path d=\"m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16\"/>',mail:'<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/><path d=\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\"/>',more:'<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>',play:'<path d=\"M6 3l14 9-14 9V3z\"/>',back:'<path d=\"M19 12H5M12 19l-7-7 7-7\"/>',restart:'<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>',pause:'<path d=\"M6 4h4v16H6zM14 4h4v16h-4z\"/>',bug:'<path d=\"M8 2l1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3 3 0 1 1 6 0v1\"/><path d=\"M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4\"/>'},u=(e,t=\"\")=>`<svg class=\"i ${t}\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">${Ke[e]||Ke.file}</svg>`,N=\"application/vnd.google-apps.folder\",Ge={video:[\"mp4\",\"webm\",\"mkv\",\"mov\",\"m4v\",\"avi\",\"wmv\",\"flv\",\"mpg\",\"mpeg\",\"ts\",\"3gp\",\"asf\",\"rm\",\"rmvb\",\"m3u8\"],audio:[\"mp3\",\"flac\",\"wav\",\"ogg\",\"oga\",\"opus\",\"m4a\",\"aac\",\"wma\",\"alac\"],image:[\"jpg\",\"jpeg\",\"png\",\"gif\",\"webp\",\"avif\",\"bmp\",\"svg\",\"ico\",\"tif\",\"tiff\",\"heic\"],archive:[\"zip\",\"rar\",\"7z\",\"tar\",\"gz\",\"bz2\",\"xz\",\"iso\"],code:[\"txt\",\"md\",\"markdown\",\"json\",\"js\",\"mjs\",\"ts\",\"tsx\",\"jsx\",\"css\",\"scss\",\"html\",\"htm\",\"xml\",\"yml\",\"yaml\",\"toml\",\"ini\",\"cfg\",\"conf\",\"log\",\"csv\",\"tsv\",\"srt\",\"vtt\",\"ass\",\"nfo\",\"sh\",\"bat\",\"ps1\",\"py\",\"rb\",\"php\",\"go\",\"rs\",\"java\",\"kt\",\"c\",\"h\",\"cpp\",\"hpp\",\"cs\",\"swift\",\"sql\",\"lua\",\"r\",\"dart\",\"env\",\"gitignore\"],sheet:[\"xls\",\"xlsx\",\"ods\"],slides:[\"ppt\",\"pptx\",\"odp\"],text:[\"doc\",\"docx\",\"odt\",\"rtf\",\"epub\"]},fe={\"application/vnd.google-apps.document\":{name:\"Google Doc\",icon:\"text\",formats:[\"pdf\",\"docx\",\"txt\"]},\"application/vnd.google-apps.spreadsheet\":{name:\"Google Sheet\",icon:\"sheet\",formats:[\"pdf\",\"xlsx\",\"csv\"]},\"application/vnd.google-apps.presentation\":{name:\"Google Slides\",icon:\"slides\",formats:[\"pdf\",\"pptx\"]},\"application/vnd.google-apps.drawing\":{name:\"Google Drawing\",icon:\"image\",formats:[\"png\",\"pdf\"]}};function A(e){return(e.fileExtension||(e.name.includes(\".\")?e.name.split(\".\").pop():\"\")).toLowerCase()}function re(e){if(e.mimeType===N)return\"folder\";if(fe[e.mimeType])return\"gdoc\";const t=A(e),n=e.mimeType||\"\";if(t===\"pdf\"||n===\"application/pdf\")return\"pdf\";for(const a of[\"video\",\"audio\",\"image\"])if(Ge[a].includes(t)||n.startsWith(a+\"/\"))return a;for(const a of[\"archive\",\"code\",\"sheet\",\"slides\",\"text\"])if(Ge[a].includes(t))return a;return n.startsWith(\"text/\")?\"code\":\"file\"}function Te(e){const t=re(e);return t===\"gdoc\"?u(fe[e.mimeType].icon,\"t-gdoc\"):u(t===\"file\"?\"file\":t,\"t-\"+t)}async function X(e,t={},n=3){let a;for(let i=0;i<n;i++)try{const l=await fetch(e,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify(t)}),s=await l.json().catch(()=>null);if(l.status===401&&S.login)return location.href=\"/login?error=\"+encodeURIComponent(s?.error?.message||\"Please sign in\"),new Promise(()=>{});if(!l.ok)throw new Error(s?.error?.message||s?.message||`Request failed (${l.status})`);if(!s)throw new Error(\"Empty response\");return s}catch(l){if(a=l,/not found|invalid/i.test(l.message))break;i<n-1&&await nt(700*(i+1))}throw a}const le=e=>\"gdi-pw:\"+e;function Ee(e){for(let t=e.replace(/[^/]*$/,\"\");t;t=t.replace(/[^/]*\\/$/,\"\")){const n=sessionStorage.getItem(le(t));if(n!==null)return n}return\"\"}const _e=new Map;function Se(e,t=\"ok\"){let n=d(\"#toasts\");n||(n=document.createElement(\"div\"),n.id=\"toasts\",document.body.appendChild(n));const a=document.createElement(\"div\");a.className=\"toast \"+t,a.innerHTML=u(t===\"error\"?\"alert\":\"check\")+`<span>${c(e)}</span>`,n.appendChild(a),setTimeout(()=>{a.classList.add(\"out\"),setTimeout(()=>a.remove(),250)},2600)}const E={get theme(){return localStorage.getItem(\"gdi-theme\")||\"auto\"},set theme(e){localStorage.setItem(\"gdi-theme\",e)},get view(){return localStorage.getItem(\"gdi-view\")||(m.default_view===\"grid\"?\"grid\":\"list\")},set view(e){localStorage.setItem(\"gdi-view\",e)},get sort(){try{return JSON.parse(localStorage.getItem(\"gdi-sort\"))||{by:\"name\",dir:1}}catch{return{by:\"name\",dir:1}}},set sort(e){localStorage.setItem(\"gdi-sort\",JSON.stringify(e))}};function He(){let e=E.theme;if([\"auto\",\"light\",\"dark\"].includes(e)||(e=\"auto\"),e===\"auto\"){const n=String(m.theme||\"auto\").toLowerCase();n===\"auto\"?e=matchMedia(\"(prefers-color-scheme: dark)\").matches?\"dark\":\"light\":e=[\"dark\",\"darkly\",\"cyborg\",\"slate\",\"solar\",\"superhero\",\"vapor\",\"quartz\"].includes(n)?\"dark\":\"light\"}document.documentElement.dataset.theme=e;const t=d(\"#theme-btn\");t&&(t.innerHTML=u(E.theme===\"auto\"?\"auto\":E.theme===\"dark\"?\"moon\":\"sun\"),t.title=\"Theme: \"+E.theme)}matchMedia(\"(prefers-color-scheme: dark)\").addEventListener?.(\"change\",He);function Ce(){const e=location.pathname,t=new URLSearchParams(location.search);if(e===\"/fallback\")return{page:t.has(\"a\")?\"file\":\"list\",fallback:!0,id:t.get(\"id\")||\"\",drive:0,play:t.has(\"play\")};let n=e.match(/^\\/(\\d+):search$/);return n?{page:\"search\",drive:+n[1],q:t.get(\"q\")||\"\"}:(n=e.match(/^\\/(\\d+):(\\/.*)$/),n?{page:n[2].endsWith(\"/\")?\"list\":\"file\",drive:+n[1],path:n[2],play:t.has(\"play\")}:{page:\"home\",drive:0})}let k=0,L=Ce();function j(e,t=!1){e===location.pathname+location.search&&!t||(history[t?\"replaceState\":\"pushState\"]({y:0,film:!t&&/[?&]play=/.test(e)},\"\",e),pe(),window.scrollTo(0,0))}document.addEventListener(\"click\",e=>{const t=e.target.closest(\"a[href]\");if(!t||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||t.target||t.hasAttribute(\"download\")||t.dataset.native!==void 0)return;const n=new URL(t.href,location.href);n.origin===location.origin&&/^\\/(\\d+:|fallback$|$)/.test(n.pathname)&&(e.preventDefault(),j(n.pathname+n.search))});let ve=\"\";window.addEventListener(\"popstate\",()=>{ve&&(history.replaceState(history.state,\"\",ve),document.title=\"\"),ve=\"\",pe()});function st(){return m.logo_image&&m.logo_link_name?`<img src=\"${c(m.logo_link_name)}\" alt=\"${c(S.siteName)}\" style=\"${m.logo_height?`height:${c(m.logo_height)};`:\"height:28px;\"}${m.logo_width?`width:${c(m.logo_width)};`:\"\"}\">`:`<span class=\"brand-mark\"></span><span class=\"brand-name\">${c(m.logo_link_name||S.siteName)}</span>`}function ot(){document.body.classList.toggle(\"fixed-header\",m.fixed_header!==!1),document.body.classList.toggle(\"fixed-footer\",!!m.fixed_footer),Tt.innerHTML=`\n<header class=\"topbar\">\n  <div class=\"topbar-inner\">\n    <a class=\"brand\" href=\"/\">${st()}</a>\n    ${I.length>1?`<div class=\"menu\" id=\"drive-menu\">\n      <button class=\"btn btn-ghost drive-btn\" data-menu>${u(\"drive\")}<span class=\"drive-name\"></span>${u(\"down\",\"sm\")}</button>\n      <div class=\"menu-pop\">${I.map((e,t)=>`<a class=\"menu-item\" data-drive=\"${t}\" href=\"/${t}:/\">${u(\"drive\")}<span>${c(e)}</span></a>`).join(\"\")}</div>\n    </div>`:\"\"}\n    <form class=\"search\" id=\"search-form\" role=\"search\">\n      ${u(\"search\")}\n      <input id=\"search-input\" type=\"search\" name=\"q\" placeholder=\"Search files\" autocomplete=\"off\" aria-label=\"Search\">\n      <kbd>/</kbd>\n    </form>\n    <div class=\"top-actions\">\n      ${m.contact_link?`<a class=\"btn btn-ghost btn-icon\" href=\"${c(m.contact_link)}\" target=\"_blank\" rel=\"noopener\" title=\"Contact\">${u(\"mail\")}</a>`:\"\"}\n      <button class=\"btn btn-ghost btn-icon\" id=\"theme-btn\" type=\"button\"></button>\n      ${S.login&&m.show_logout_button!==!1?`<a class=\"btn btn-ghost btn-icon\" href=\"/logout\" data-native title=\"Sign out\">${u(\"logout\")}</a>`:\"\"}\n    </div>\n  </div>\n  <div class=\"progress\" id=\"progress\"></div>\n</header>\n<main id=\"content\" class=\"container\"></main>\n${m.show_quota?'<div class=\"container\"><div class=\"quota\" id=\"quota\" hidden><div class=\"quota-text\"></div><div class=\"quota-bar\"><span></span></div></div></div>':\"\"}\n<footer class=\"footer\"${m.hide_footer?\" hidden\":\"\"}>\n  <div class=\"container footer-inner\">\n    <span>\\xA9 ${c(m.copyright_year||new Date().getFullYear())} ${m.company_link?`<a href=\"${c(m.company_link)}\" target=\"_blank\" rel=\"noopener\">${c(m.company_name||S.siteName)}</a>`:c(m.company_name||S.siteName)}</span>\n    ${m.credit?`<span class=\"muted\">Powered by <a href=\"https://gitlab.com/GoogleDriveIndex/Google-Drive-Index\" target=\"_blank\" rel=\"noopener\">Google Drive Index</a> v${c(S.version)} (${c(S.build)})</span>`:\"\"}\n  </div>\n</footer>\n<div class=\"selbar\" id=\"selbar\" hidden>\n  <span id=\"sel-count\"></span>\n  <button class=\"btn btn-sm\" id=\"sel-copy\">${u(\"copy\")}Copy links</button>\n  <button class=\"btn btn-sm btn-ghost btn-icon\" id=\"sel-clear\" title=\"Clear selection\">${u(\"x\")}</button>\n</div>`,d(\"#theme-btn\").addEventListener(\"click\",()=>{E.theme={auto:\"light\",light:\"dark\",dark:\"auto\"}[E.theme]||\"auto\",He(),Se(\"Theme: \"+E.theme)}),He(),d(\"#search-form\").addEventListener(\"submit\",e=>{e.preventDefault();const t=d(\"#search-input\").value.trim();t&&j(`/${L.drive||0}:search?q=${encodeURIComponent(t)}`)}),document.addEventListener(\"click\",e=>{const t=e.target.closest(\"[data-menu]\");B(\".menu.open\").forEach(n=>{(!t||n!==t.parentElement)&&n.classList.remove(\"open\")}),t&&(e.preventDefault(),t.parentElement.classList.toggle(\"open\"))}),document.addEventListener(\"keydown\",e=>{const t=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);e.key===\"/\"&&!t&&(e.preventDefault(),d(\"#search-input\").focus()),e.key===\"Escape\"&&(B(\".menu.open\").forEach(n=>n.classList.remove(\"open\")),t&&document.activeElement.blur(),je())}),d(\"#sel-copy\").addEventListener(\"click\",()=>{const e=Array.from(U.values());e.length&&he(e.join(`\n`),se(e.length,\"link\")+\" copied\")}),d(\"#sel-clear\").addEventListener(\"click\",je),m.show_quota&&lt(),m.debug_mode&&de.mount()}function rt(){const e=d(\".drive-name\");e&&(e.textContent=I[L.drive]||I[0]||\"\"),B(\"#drive-menu .menu-item\").forEach(n=>n.classList.toggle(\"active\",+n.dataset.drive===L.drive&&L.page!==\"home\"));const t=d(\"#search-input\");t&&(t.value=L.page===\"search\"?L.q:\"\"),d(\"#drive-menu\")?.toggleAttribute(\"hidden\",L.page===\"home\")}function K(e){const t=d(\"#progress\");t&&t.classList.toggle(\"on\",e)}async function lt(){try{const n=(await(await fetch(`/${L.drive||0}:quota`)).json()).storageQuota;if(!n)return;const a=+n.usage||0,i=+n.limit||0,l=i?Math.min(100,a/i*100):0,s=d(\"#quota\");d(\".quota-text\",s).textContent=i?`${z(a)} of ${z(i)} used (${l.toFixed(1)}%)`:`${z(a)} used`,d(\".quota-bar span\",s).style.width=l+\"%\",s.classList.toggle(\"warn\",l>90),s.hidden=!1}catch{}}const U=new Map;function ge(){const e=d(\"#selbar\");if(!e)return;e.hidden=U.size===0,d(\"#sel-count\").textContent=se(U.size,\"file\")+\" selected\";const t=d(\"#select-all\");if(t){const n=B(\".row-check\");t.checked=n.length>0&&n.every(a=>a.checked),t.indeterminate=!t.checked&&n.some(a=>a.checked)}}function je(){U.clear(),B(\".row-check\").forEach(e=>{e.checked=!1,e.closest(\".item\")?.classList.remove(\"selected\")}),ge()}function ye(e){return`<nav class=\"crumbs\" aria-label=\"Breadcrumb\">${e.map((t,n)=>{const a=n===e.length-1,i=`${t.icon?u(t.icon,\"sm\"):\"\"}<span>${c(t.label)}</span>`;return(n?u(\"right\",\"sep\"):\"\")+(a||!t.href?`<span class=\"crumb current\" title=\"${c(t.label)}\">${i}</span>`:`<a class=\"crumb\" href=\"${c(t.href)}\" title=\"${c(t.label)}\">${i}</a>`)}).join(\"\")}</nav>`}function De(e,t,n){const a=[{label:I[e]||\"Drive\",href:`/${e}:/`,icon:\"drive\"}],i=t.split(\"/\").filter(Boolean);let l=`/${e}:/`;return i.forEach((s,p)=>{const y=p===i.length-1;l+=s+(y&&n?\"\":\"/\"),a.push({label:ue(s),href:l})}),I.length>1&&a.unshift({label:\"Home\",href:\"/\",icon:\"home\"}),ye(a)}const G=(e,t,n=\"\",a=\"\")=>`<div class=\"empty\">${u(e)}<h3>${c(t)}</h3>${n?`<p>${c(n)}</p>`:\"\"}${a}</div>`,Z=e=>G(\"alert\",\"Something went wrong\",String(e?.message||e),'<button class=\"btn\" onclick=\"location.reload()\">Try again</button>'),Ie=e=>`<div class=\"skeleton\">${'<div class=\"sk-row\"><span></span><span></span><span></span></div>'.repeat(e)}</div>`;function F(e){document.title=e?`${e} \\xB7 ${S.siteName}`:S.siteName}const O=()=>d(\"#content\");function We(){if(I.length===1)return j(\"/0:/\",!0);F(\"\"),O().innerHTML=`\n<section class=\"hero\">\n  <h1>${c(S.siteName)}</h1>\n  <p class=\"muted\">${se(I.length,\"drive\")} available</p>\n</section>\n<div class=\"drive-grid\">${I.map((e,t)=>`\n  <a class=\"drive-card\" href=\"/${t}:/\">\n    <span class=\"drive-card-icon\">${u(\"drive\")}</span>\n    <span class=\"drive-card-name\">${c(e)}</span>\n    ${u(\"right\",\"chev\")}\n  </a>`).join(\"\")}\n</div>`}function Pe(e){const t=E.view,n=E.sort;return`\n${e}\n<div id=\"head-md\" class=\"markdown card\" hidden></div>\n<div class=\"toolbar\">\n  <div class=\"filter\">${u(\"search\",\"sm\")}<input id=\"filter\" type=\"search\" placeholder=\"Filter this folder\" autocomplete=\"off\"></div>\n  <div class=\"toolbar-right\">\n    <span class=\"muted count\" id=\"count\"></span>\n    <label class=\"select\" title=\"Sort\">${u(\"sort\",\"sm\")}\n      <select id=\"sort\">\n        ${[[\"name\",1,\"Name A\\u2013Z\"],[\"name\",-1,\"Name Z\\u2013A\"],[\"date\",-1,\"Newest\"],[\"date\",1,\"Oldest\"],[\"size\",-1,\"Largest\"],[\"size\",1,\"Smallest\"]].map(([a,i,l])=>`<option value=\"${a}:${i}\"${n.by===a&&n.dir===i?\" selected\":\"\"}>${l}</option>`).join(\"\")}\n      </select>\n    </label>\n    <div class=\"segmented\" role=\"group\" aria-label=\"View\">\n      <button class=\"btn btn-ghost btn-icon${t===\"list\"?\" active\":\"\"}\" data-view=\"list\" title=\"List view\">${u(\"list\")}</button>\n      <button class=\"btn btn-ghost btn-icon${t===\"grid\"?\" active\":\"\"}\" data-view=\"grid\" title=\"Grid view\">${u(\"grid\")}</button>\n    </div>\n  </div>\n</div>\n<div class=\"card listing ${t}\" id=\"listing\">\n  ${t===\"list\"?`<div class=\"list-head\">\n    ${m.allow_selecting_files?'<input type=\"checkbox\" id=\"select-all\" class=\"check\" aria-label=\"Select all\">':\"<span></span>\"}\n    <span>Name</span><span class=\"col-size\">${m.display_size?\"Size\":\"\"}</span><span class=\"col-date\">${m.display_time?\"Modified\":\"\"}</span><span></span>\n  </div>`:\"\"}\n  <div id=\"items\">${Ie(8)}</div>\n  <div id=\"sentinel\"></div>\n</div>\n<div id=\"readme-md\" class=\"markdown card\" hidden></div>`}function ze(e){const t=k,n=e.cached||{items:[],next:null,index:0,done:!1};let a=!1,i=\"\";const l=d(\"#items\"),s=d(\"#listing\");function p(){const{by:o,dir:r}=E.sort,w=n.items.filter(x=>!i||x.name.toLowerCase().includes(i)),$=w.filter(x=>x.mimeType===N),v=w.filter(x=>x.mimeType!==N),M=(x,b)=>o===\"size\"?r*((+x.size||0)-(+b.size||0)):o===\"date\"?r*(new Date(x.modifiedTime||0)-new Date(b.modifiedTime||0)):r*x.name.localeCompare(b.name,void 0,{numeric:!0,sensitivity:\"base\"});return $.sort(o===\"size\"?(x,b)=>x.name.localeCompare(b.name,void 0,{numeric:!0}):M),v.sort(M),$.concat(v)}function y(o,r){const w=o.mimeType===N,$=e.hrefFor(o),v=o.link?R(o.link):\"\",M=fe[o.mimeType],x=m.allow_selecting_files&&!w&&v,b=x&&U.has(v),_=!w&&m.display_size?z(o.size):\"\",ne=m.display_time?ke(o.modifiedTime):\"\",ae=w?\"\":`\n        <button class=\"btn btn-ghost btn-icon act\" data-act=\"copy\" title=\"Copy link\">${u(\"link\")}</button>\n        ${m.display_download?M?`<a class=\"btn btn-ghost btn-icon act\" href=\"${c(v)}&fmt=${M.formats[0]}\" title=\"Export as ${M.formats[0].toUpperCase()}\" download>${u(\"download\")}</a>`:`<a class=\"btn btn-ghost btn-icon act\" href=\"${c(v)}\" title=\"Download\" download>${u(\"download\")}</a>`:\"\"}`,ie=$?`href=\"${c($)}\"`:'href=\"#\" data-open=\"1\"',me=x?`<input type=\"checkbox\" class=\"check row-check\" data-link=\"${c(v)}\"${b?\" checked\":\"\"} aria-label=\"Select ${c(o.name)}\">`:'<span class=\"check-gap\"></span>';if(E.view===\"grid\"){const q=re(o),V=o.hasThumbnail&&o.link&&(q===\"image\"||q===\"video\")?`<img loading=\"lazy\" decoding=\"async\" src=\"${c(Le(o.link))}&thumb=1\" alt=\"\" onerror=\"this.remove()\">`:\"\";return`<div class=\"item tile${w?\" folder\":\"\"}${b?\" selected\":\"\"}\" data-idx=\"${r}\">\n  <a class=\"tile-media t-${q}\" ${ie}>${Te(o)}${V}${q===\"video\"&&V?`<span class=\"tile-play\">${u(\"play\")}</span>`:\"\"}</a>\n  <div class=\"tile-body\">\n    ${x?me:\"\"}\n    <a class=\"tile-name\" ${ie} title=\"${c(o.name)}\">${c(o.name)}</a>\n    <div class=\"tile-meta\">${c([_,ne].filter(Boolean).join(\" \\xB7 \"))}</div>\n  </div>\n  <div class=\"tile-acts\">${ae}</div>\n</div>`}return`<div class=\"item row${b?\" selected\":\"\"}\" data-idx=\"${r}\">\n  ${me}\n  <a class=\"row-name\" ${ie} title=\"${c(o.name)}\">${Te(o)}<span>${c(o.name)}</span></a>\n  <span class=\"col-size muted\">${c(_)}</span>\n  <span class=\"col-date muted\">${c(ne)}</span>\n  <span class=\"row-acts\">${ae}</span>\n</div>`}let f=[];function g(){if(t!==k)return;f=p(),!n.items.length&&n.done?l.innerHTML=e.emptyHtml||G(\"folder\",\"This folder is empty\"):!f.length&&i?l.innerHTML=G(\"search\",\"No matches\",`Nothing here matches \\u201C${i}\\u201D.`):l.innerHTML=f.map(y).join(\"\")+(n.done?\"\":Ie(2));const o=n.items.filter(v=>v.mimeType===N).length,r=n.items.length-o,w=n.items.reduce((v,M)=>v+(+M.size||0),0),$=[];o&&$.push(se(o,\"folder\")),r&&$.push(se(r,\"file\")),m.display_size&&w&&$.push(z(w)),d(\"#count\").textContent=$.join(\" \\xB7 \")+(n.done?\"\":\" \\u2026\"),ge()}async function h(){if(!(a||n.done||t!==k)){a=!0,K(!0);try{const o=await e.fetchPage(n.next,n.index);if(t!==k)return;if(o?.error?.code===401){n.done=!0,e.onPassword?.(o.error.lock);return}const r=o?.data?.files||[];n.items.push(...r),n.next=o.nextPageToken||null,n.index=(o.curPageIndex||0)+1,n.done=!n.next,e.cacheKey&&_e.set(e.cacheKey,{...n,items:n.items.slice(),t:Date.now()}),g(),n.done&&e.onDone?.(n.items)}catch(o){if(t!==k)return;n.items.length?Se(o.message,\"error\"):l.innerHTML=Z(o),n.done=!0}finally{a=!1,K(!1)}!n.done&&t===k&&T(d(\"#sentinel\"))&&h()}}function T(o){return o?o.getBoundingClientRect().top<innerHeight+600:!1}const P=new IntersectionObserver(o=>{o.some(r=>r.isIntersecting)&&h()},{rootMargin:\"600px\"});P.observe(d(\"#sentinel\"));const D=()=>{t!==k&&P.disconnect()};window.addEventListener(\"popstate\",D,{once:!0}),d(\"#filter\").addEventListener(\"input\",o=>{i=o.target.value.trim().toLowerCase(),g()}),d(\"#sort\").addEventListener(\"change\",o=>{const[r,w]=o.target.value.split(\":\");E.sort={by:r,dir:+w},g()}),B(\"[data-view]\").forEach(o=>o.addEventListener(\"click\",()=>{if(E.view===o.dataset.view)return;E.view=o.dataset.view,B(\"[data-view]\").forEach(w=>w.classList.toggle(\"active\",w===o)),s.classList.toggle(\"grid\",E.view===\"grid\"),s.classList.toggle(\"list\",E.view===\"list\");const r=d(\".list-head\",s);if(r)r.hidden=E.view===\"grid\";else if(E.view===\"list\"){pe();return}g()})),s.addEventListener(\"change\",o=>{if(o.target.id===\"select-all\")B(\".row-check\",s).forEach(r=>{r.checked=o.target.checked,r.closest(\".item\").classList.toggle(\"selected\",r.checked),r.checked?U.set(r.dataset.link,r.dataset.link):U.delete(r.dataset.link)}),ge();else if(o.target.classList.contains(\"row-check\")){const r=o.target;r.closest(\".item\").classList.toggle(\"selected\",r.checked),r.checked?U.set(r.dataset.link,r.dataset.link):U.delete(r.dataset.link),ge()}}),s.addEventListener(\"click\",o=>{const r=o.target.closest(\".item\");if(!r)return;const w=f[+r.dataset.idx];if(!w)return;if(o.target.closest(\"[data-act]\")?.dataset.act===\"copy\"){o.preventDefault(),he(R(w.link));return}o.target.closest(\"[data-open]\")&&e.onOpen&&(o.preventDefault(),e.onOpen(w))}),n.items.length&&(g(),n.done&&e.onDone?.(n.items)),h()}async function Je(e,t){await Promise.all([C(\"https://cdn.jsdelivr.net/npm/marked@13.0.3/marked.min.js\"),C(\"https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js\")]),e.innerHTML=window.DOMPurify.sanitize(window.marked.parse(t)),e.hidden=!1}function Xe(e){const t=k,n=i=>e.find(l=>l.name.toLowerCase()===i&&l.link),a=[];if(m.render_head_md){const i=n(\"head.md\");i&&a.push([i,\"#head-md\"])}if(m.render_readme_md){const i=n(\"readme.md\");i&&a.push([i,\"#readme-md\"])}a.forEach(async([i,l])=>{try{const s=\"gdi-md:\"+i.name+i.modifiedTime+i.size;let p=sessionStorage.getItem(s);if(p===null){const y=await fetch(Me(i.link));if(!y.ok)return;p=await y.text();try{sessionStorage.setItem(s,p)}catch{}}t===k&&await Je(d(l),p)}catch{}})}function ct(){const e=L;if(e.fallback){F(\"Shared folder\"),O().innerHTML=Pe(ye([{label:\"Home\",href:\"/\",icon:\"home\"},{label:\"Shared folder\"}]));const a=le(e.id);ze({fetchPage:(i,l)=>X(\"/0:fallback\",{id:e.id,type:\"folder\",page_token:i,page_index:l,password:sessionStorage.getItem(a)||\"\"}),onPassword:()=>Ne(d(\"#items\"),a),hrefFor:i=>`/fallback?id=${encodeURIComponent(i.id)}${i.mimeType===N?\"\":\"&a=view\"}`,cacheKey:\"fb:\"+e.id,cached:Re(\"fb:\"+e.id),onDone:Xe});return}const t=e.path.split(\"/\").filter(Boolean);F(t.length?ue(t[t.length-1]):I[e.drive]),O().innerHTML=Pe(De(e.drive,e.path,!1));const n=location.pathname;ze({fetchPage:(a,i)=>X(n,{page_token:a,page_index:i,password:Ee(n)}),hrefFor:a=>n+encodeURIComponent(a.name)+(a.mimeType===N?\"/\":\"?a=view\"),cacheKey:\"p:\"+n,cached:Re(\"p:\"+n),onDone:Xe,onPassword:a=>Ne(d(\"#items\"),le(`/${e.drive}:${a||e.path}`))})}function Re(e){const t=_e.get(e);return!t||Date.now()-t.t>300*1e3?null:{items:t.items.slice(),next:t.next,index:t.index,done:t.done}}function Ne(e,t){const n=sessionStorage.getItem(t)!==null;sessionStorage.removeItem(t),e.innerHTML=`<form class=\"password-form\" id=\"pw-form\">${u(\"lock\")}<h3>${n?\"Wrong password, try again\":\"This folder is password protected\"}</h3>\n      <input type=\"password\" class=\"input\" id=\"pw\" placeholder=\"Password\" autofocus required>\n      <button class=\"btn btn-primary\">Unlock</button></form>`,d(\"#pw-form\").addEventListener(\"submit\",a=>{a.preventDefault(),sessionStorage.setItem(t,d(\"#pw\").value),pe()})}function dt(){const e=L;F(\"Search: \"+e.q),O().innerHTML=Pe(`<div class=\"page-head\"><h1>Results for \\u201C${c(e.q)}\\u201D</h1><p class=\"muted\">in ${c(I[e.drive]||\"Drive\")}</p></div>`),d(\"#filter\").placeholder=\"Filter results\",ze({fetchPage:(t,n)=>X(`/${e.drive}:search`,{q:e.q,page_token:t,page_index:n}),hrefFor:()=>null,onOpen:pt,emptyHtml:G(\"search\",\"No results\",`Nothing matched \\u201C${e.q}\\u201D. Try fewer or different words.`)})}async function pt(e){const t=e.mimeType===N,n=`/fallback?id=${encodeURIComponent(e.id)}${t?\"\":\"&a=view\"}`;K(!0);try{const a=await fetch(`/${e.rootIdx>=0?e.rootIdx:L.drive}:id2path`,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({id:e.id})}),i=await a.json().catch(()=>({}));if(a.ok&&i.path)return j(i.path+(t?\"\":\"?a=view\"))}catch{}finally{K(!1)}j(n)}const mt=/\\b(2160p|1440p|1080p|720p|480p|4K|UHD|HDR10\\+?|HDR|Dolby[ .]?Vision|DV|10bit|x26[45]|H\\.?26[45]|HEVC|AVC|AV1|Blu-?Ray|BDRip|BRRip|REMUX|WEB[-. ]?DL|WEB[-. ]?Rip|HDTV|HDRip|DVDRip|DDP?\\+?[. ]?[257]\\.[01]|DTS(?:-HD)?|TrueHD|Atmos|AAC(?:[. ]?[257]\\.[01])?|FLAC)(?![a-z0-9])/gi;function Y(e){let t=e.replace(/\\.[a-z0-9]{2,5}$/i,\"\");for(let g=0;g<2;g++)t=t.replace(/^\\s*(?:\\[[^\\]]*\\]|@\\S+|www\\.\\S+)\\s*[-–_]*\\s*/i,\"\")||t;const n=g=>(/\\s/.test(g.trim())?g.replace(/_/g,\" \"):g.replace(/[._]+/g,\" \")).replace(/\\s+/g,\" \").replace(/^[\\s.–-]+|[\\s.([{–-]+$/g,\"\"),a=[...t.matchAll(mt)],i=[...new Map(a.map(g=>[g[0].toLowerCase(),g[0].replace(/^(DDP?\\+?|AAC)[. ]/i,\"$1 \")])).values()].slice(0,5);let l=a.length?a[0].index:t.length;const s=t.match(/(?:^|[^a-z0-9])S(\\d{1,2})[. _]?E(\\d{1,3})(?!\\d)/i),p=[...t.slice(0,l).matchAll(/(?<![\\dp])(?:19|20)\\d{2}(?![\\dp])/g)].filter(g=>g.index>0),y=p.length?p[p.length-1]:null;let f=\"\";if(s){const g=s.index+s[0].length;f=l>g?n(t.slice(g,l)):\"\",l=Math.min(l,s.index)}return y&&(l=Math.min(l,y.index)),{title:n(t.slice(0,l))||n(t)||e,year:y?y[0]:\"\",episode:s?`Season ${+s[1]}, episode ${+s[2]}`:\"\",sub:f,tags:i}}const ut=e=>{const t=Math.floor(e/3600),n=Math.floor(e/60)%60,a=String(Math.floor(e%60)).padStart(2,\"0\");return t?`${t}:${String(n).padStart(2,\"0\")}:${a}`:`${n}:${a}`},ce=(e,t)=>e.hasThumbnail&&e.link?Le(e.link)+\"&thumb=\"+(t?2:1):\"\";let W=null;async function ht(){const e=L,t=k,n=location.pathname+(e.fallback?\"?id=\"+e.id:\"\");if(W?.key===n&&Date.now()-W.t<600*1e3)return F(W.file.name),Ze(W.file,t);const a=e.fallback?\"\":ue(e.path.split(\"/\").pop());F(a||\"File\"),O().innerHTML=`${e.fallback?ye([{label:\"Home\",href:\"/\",icon:\"home\"},{label:\"File\"}]):De(e.drive,e.path,!0)}\n<section class=\"viewer card\"><div class=\"viewer-head\">${Ie(1)}</div><div class=\"viewer-body\"><div class=\"spinner\"></div></div></section>`,K(!0);let i;try{i=e.fallback?await X(\"/0:fallback\",{id:e.id,password:sessionStorage.getItem(le(e.id))||\"\"}):await X(location.pathname,{password:Ee(location.pathname)})}catch(l){t===k&&(d(\".viewer\").outerHTML=`<section class=\"card\">${Z(l)}</section>`);return}finally{K(!1)}if(t===k){if(i.error?.code===401)return Ne(d(\".viewer\"),le(e.fallback?e.id:`/${e.drive}:${i.error.lock}`));if(i.mimeType===N)return j(location.pathname+\"/\",!0);F(i.name),W={key:n,file:i,t:Date.now()},Ze(i,t)}}function Ze(e,t){const n=re(e)===\"video\";if(n&&L.play&&!m.disable_player)return gt(e,t);if(n)return vt(e,t);d(\".viewer\")||(O().innerHTML='<section class=\"viewer\"></section>'),yt(e,t)}const ft=[[\"VLC\",e=>`vlc://${e}`],[\"PotPlayer\",e=>`potplayer://${e}`],[\"IINA\",e=>`iina://weblink?url=${encodeURIComponent(e)}`],[\"nPlayer\",e=>`nplayer-${e}`],[\"MX Player\",(e,t)=>`intent:${e}#Intent;package=com.mxtech.videoplayer.ad;S.title=${encodeURIComponent(t)};end`],[\"MX Player Pro\",(e,t)=>`intent:${e}#Intent;package=com.mxtech.videoplayer.pro;S.title=${encodeURIComponent(t)};end`],[\"mpv (Android)\",e=>`intent://${e.replace(/^https?:\\/\\//,\"\")}#Intent;type=video/any;package=is.xyz.mpv;scheme=https;end;`],[\"mpv\",e=>`mpv://${btoa(e)}`],[\"1DM\",(e,t)=>`intent:${e}#Intent;component=idm.internet.download.manager/idm.internet.download.manager.Downloader;S.title=${encodeURIComponent(t)};end`]],Ye=(e,t,n)=>`<div class=\"menu\"><button class=\"btn\" data-menu>${u(\"external\")}Open in${u(\"down\",\"sm\")}</button>\n          <div class=\"menu-pop${n?\" right\":\"\"}\">${ft.map(([a,i])=>`<a class=\"menu-item\" href=\"${c(i(t,e.name))}\" data-native>${c(a)}</a>`).join(\"\")}</div></div>`,we=()=>location.pathname+(L.fallback?`?id=${encodeURIComponent(L.id)}&a=view`:\"?a=view\");function vt(e,t){const n=R(e.link),a=Y(e.name),i=!m.disable_player,l=i&&H.remember_position!==!1?Be(J()):0,s=m.poster||ce(e,!0),p=c(we()+\"&play=1\"),y=`${u(\"video\")}${s?`<img src=\"${c(s)}\" alt=\"\" onerror=\"this.remove()\">`:\"\"}`,f=[a.year,a.episode,A(e).toUpperCase(),m.display_size?z(e.size):\"\",m.display_time?ke(e.modifiedTime):\"\"].filter(Boolean),g=(H.player||\"movi\")!==\"movi\"&&/^(mkv|avi|wmv|flv|rmvb?|asf)$/.test(A(e));O().innerHTML=`<div class=\"film\">\n  ${s?`<div class=\"film-backdrop\"><img src=\"${c(s)}\" alt=\"\" onerror=\"this.parentElement.remove()\"></div>`:\"\"}\n  ${L.fallback?ye([{label:\"Home\",href:\"/\",icon:\"home\"},{label:a.title}]):De(L.drive,L.path,!0)}\n  <section class=\"film-main\">\n    ${i?`<a class=\"film-poster\" href=\"${p}\" aria-label=\"Play\">${y}<span class=\"film-play\">${u(\"play\")}</span></a>`:`<div class=\"film-poster\">${y}</div>`}\n    <div>\n      <h1>${c(a.title)}</h1>\n      ${a.sub?`<p class=\"film-sub\">${c(a.sub)}</p>`:\"\"}\n      <p class=\"film-facts\">${f.map(h=>`<span>${c(h)}</span>`).join(\"\")}${a.tags.map(h=>`<b>${c(h)}</b>`).join(\"\")}</p>\n      <div class=\"film-actions\">\n        ${i?`<a class=\"btn btn-primary play\" href=\"${p}\">${u(\"play\")}${l?\"Resume from \"+ut(l):\"Play\"}</a>`:\"\"}\n        ${l?`<button class=\"btn\" id=\"restart\">${u(\"restart\")}Start over</button>`:\"\"}\n        ${m.disable_video_download?\"\":`<a class=\"btn\" href=\"${c(n)}\" download>${u(\"download\")}Download</a>\n        <button class=\"btn\" id=\"copy-link\">${u(\"link\")}Copy link</button>\n        ${Ye(e,n)}`}\n      </div>\n      <p class=\"film-file\">${c(e.name)}</p>\n      <p class=\"film-note\" id=\"film-subs\" hidden></p>\n      ${g?`<p class=\"film-note\">Browsers can't play every ${c(A(e).toUpperCase())} file. If it doesn't play, use \\u201COpen in\\u201D.</p>`:\"\"}\n    </div>\n  </section>\n  <section class=\"film-more\" id=\"film-more\" hidden></section>\n</div>`,d(\"#copy-link\")?.addEventListener(\"click\",()=>he(n)),d(\"#restart\")?.addEventListener(\"click\",()=>{$e(J(),0,0),j(we()+\"&play=1\")}),Ue(e).then(h=>{t!==k||!h.length||(d(\"#film-subs\").textContent=\"Subtitle files: \"+h.map(T=>T.name).join(\", \"),d(\"#film-subs\").hidden=!1)}).catch(()=>{}),Q(\"video\").then(h=>{const T=h.filter(r=>r.name!==e.name);if(t!==k||!T.length)return;const P=h.findIndex(r=>r.name===e.name),D=h.slice(P+1).concat(h.slice(0,Math.max(P,0))).slice(0,40),o=d(\"#film-more\");o.innerHTML='<h2>More in this folder</h2><div class=\"film-row\">'+D.map(r=>{const w=Y(r.name),$=ce(r);return`<a class=\"tile\" href=\"${c(r.href)}\" title=\"${c(r.name)}\"><span class=\"tile-media\">${u(\"video\")}${$?`<img loading=\"lazy\" decoding=\"async\" src=\"${c($)}\" alt=\"\" onerror=\"this.remove()\">`:\"\"}<span class=\"tile-play\">${u(\"play\")}</span></span>\n  <span class=\"tile-body\"><span class=\"tile-name\">${c(w.sub||w.title)}</span><span class=\"tile-meta\">${c([w.episode||w.year,m.display_size?z(r.size):\"\"].filter(Boolean).join(\" \\xB7 \"))}</span></span></a>`}).join(\"\")+\"</div>\",o.hidden=!1}).catch(()=>{})}function gt(e,t){const n=document.createElement(\"div\");n.className=\"theater\",n.innerHTML=`<div class=\"stage\" id=\"preview\"></div>\n<div class=\"theater-top\"><button class=\"btn btn-ghost btn-icon\" id=\"theater-back\" aria-label=\"Back\">${u(\"back\")}</button><span>${c(Y(e.name).title)}</span></div>`,O().innerHTML=\"\",document.body.appendChild(n),document.body.classList.add(\"theater-on\");let a;const i=()=>{n.classList.remove(\"idle\"),clearTimeout(a),a=setTimeout(()=>{n.querySelector(\".spinner, .empty\")||n.classList.add(\"idle\")},3e3)},l=p=>{p.key===\"Escape\"&&!document.fullscreenElement&&!p.defaultPrevented&&Ae()};[\"pointermove\",\"pointerdown\",\"keydown\"].forEach(p=>n.addEventListener(p,i)),document.addEventListener(\"keydown\",l),i(),d(\"#theater-back\").addEventListener(\"click\",Ae),te(()=>{clearTimeout(a),document.removeEventListener(\"keydown\",l),document.body.classList.remove(\"theater-on\"),n.remove()});const s=d(\"#preview\");$t(s,e,R(e.link),t).catch(p=>{t===k&&(s.innerHTML=Z(p))})}function Ae(){document.fullscreenElement&&document.exitFullscreen().catch(()=>{}),history.state?.film?(ve=we(),history.back()):j(we(),!0)}function yt(e,t){const n=re(e),a=R(e.link),i=fe[e.mimeType],l=n===\"audio\"&&m.disable_audio_download,s=[i?i.name:A(e).toUpperCase(),z(e.size),ke(e.modifiedTime,!0)].filter(Boolean);let p=\"\";i?p=i.formats.map((g,h)=>`<a class=\"btn${h===0?\" btn-primary\":\"\"}\" href=\"${c(a)}&fmt=${g}\" download>${u(\"download\")}${g.toUpperCase()}</a>`).join(\"\"):l||(p=`<a class=\"btn btn-primary\" href=\"${c(a)}\" download>${u(\"download\")}Download</a>\n        <button class=\"btn\" id=\"copy-link\">${u(\"link\")}Copy link</button>\n        ${n===\"audio\"?Ye(e,a,!0):\"\"}`),d(\".viewer\").outerHTML=`<section class=\"viewer card\">\n  <div class=\"viewer-head\">\n    <div class=\"viewer-title\">${Te(e)}<div><h1 title=\"${c(e.name)}\">${c(e.name)}</h1><p class=\"muted\">${c(s.join(\" \\xB7 \"))}</p></div></div>\n    <div class=\"viewer-actions\">${p}</div>\n  </div>\n  <div class=\"viewer-body\" id=\"preview\"></div>\n</section>`,d(\"#copy-link\")?.addEventListener(\"click\",()=>he(a));const y=d(\"#preview\"),f={audio:kt,image:Lt,pdf:Mt,code:xt};i?y.innerHTML=G(i.icon,\"Export to download\",`${i.name}s can't be previewed here. Choose a format above.`):f[n]&&!(m.disable_player&&n===\"audio\")?Promise.resolve(f[n](y,e,a,t)).catch(g=>{t===k&&(y.innerHTML=Z(g))}):y.innerHTML=G(n===\"file\"?\"file\":n,\"No preview available\",l?\"\":\"Download the file to open it.\")}async function Q(e){if(L.fallback)return[];const t=location.pathname.replace(/[^/]*$/,\"\");let n=Re(\"p:\"+t);if(!n||!n.done){const i=[];let l=null,s=0;for(let p=0;p<10;p++){const y=await X(t,{page_token:l,page_index:s,password:Ee(t)});if(i.push(...y?.data?.files||[]),l=y.nextPageToken,s=(y.curPageIndex||0)+1,!l)break}n={items:i},_e.set(\"p:\"+t,{items:i,next:null,index:s,done:!0,t:Date.now()})}const a=typeof e==\"function\"?e:i=>re(i)===e;return n.items.filter(a).sort((i,l)=>i.name.localeCompare(l.name,void 0,{numeric:!0})).map(i=>({...i,href:t+encodeURIComponent(i.name)+\"?a=view\"}))}const be=/\\.(srt|vtt|ass|ssa)$/i;function Qe(e){if(!/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(e))return\"\";try{const t=new Intl.DisplayNames([navigator.language||\"en\"],{type:\"language\"}).of(e);return t&&t.toLowerCase()!==e.toLowerCase()?t:\"\"}catch{return\"\"}}async function Ue(e){if(H.subtitles===!1||L.fallback)return[];const t=await Q(s=>be.test(s.name));if(!t.length)return[];const n=e.name.replace(/\\.[^.]+$/,\"\").toLowerCase();let a=t.filter(s=>s.name.toLowerCase().startsWith(n)),i=!0;!a.length&&(await Q(\"video\")).length===1&&(a=t,i=!1);const l=(navigator.language||\"en\").slice(0,2).toLowerCase();return a.map(s=>{const p=i?s.name.slice(n.length).replace(be,\"\").replace(/^[\\s._-]+/,\"\"):s.name.replace(be,\"\"),y=p.split(/[\\s._-]+/).filter(Boolean),f=y.find(T=>Qe(T))||\"\",g=i?y.map(T=>Qe(T)||T).join(\" \"):p,h=A(s).toLowerCase()===\"ssa\"?\"ass\":A(s).toLowerCase();return{name:g||\"Default\",lang:f.toLowerCase(),type:h,url:Me(s.link)}}).sort((s,p)=>p.lang.startsWith(l)-s.lang.startsWith(l)||s.name.localeCompare(p.name))}function wt(e){const t=n=>{const[a,i,l]=n.trim().split(\":\");return a.padStart(2,\"0\")+\":\"+i+\":\"+l.padEnd(6,\"0\")};return`WEBVTT\n\n`+e.split(`\n`).filter(n=>/^Dialogue:/.test(n)).map(n=>{const a=n.slice(9).split(\",\");return{start:t(a[1]),end:t(a[2]),text:a.slice(9).join(\",\").replace(/\\{[^}]*\\}/g,\"\").replace(/\\\\N/gi,`\n`).replace(/\\\\h/g,\" \").trim()}}).filter(n=>n.text).sort((n,a)=>n.start<a.start?-1:1).map(n=>`${n.start} --> ${n.end}\n${n.text}\n`).join(`\n`)}const Fe=new Map;async function bt(e){return Fe.has(e.url)||Fe.set(e.url,fetch(e.url).then(t=>t.ok?t.text():Promise.reject(new Error(t.status))).then(t=>(t=t.replace(/^\\uFEFF/,\"\").replace(/\\r\\n?/g,`\n`),e.type===\"ass\"&&(t=wt(t)),e.type===\"srt\"&&(t=`WEBVTT\n\n`+t.replace(/(\\d\\d:\\d\\d:\\d\\d),(\\d{3})/g,\"$1.$2\")),URL.createObjectURL(new Blob([t],{type:\"text/vtt\"})))).catch(()=>null)),Fe.get(e.url)}async function et(e){const t=await Promise.all(e.map(bt));return e.map((n,a)=>({...n,vtt:t[a]})).filter(n=>n.vtt)}const Oe=(e,t,n)=>Promise.race([e.catch(()=>n),new Promise(a=>setTimeout(()=>a(n),t))]),Ve=\"gdi-pos\";function Be(e){try{return(JSON.parse(localStorage.getItem(Ve))||{})[e]||0}catch{return 0}}function $e(e,t,n){try{const a=JSON.parse(localStorage.getItem(Ve))||{};delete a[e],t>5&&n&&t<n-10&&(a[e]=Math.floor(t));const i=Object.keys(a);i.length>100&&delete a[i[0]],localStorage.setItem(Ve,JSON.stringify(a))}catch{}}const J=()=>location.pathname+(L.fallback?\"?id=\"+L.id:\"\");function ee(e){if(H.remember_position===!1)return;const t=J();let n=0;const a=()=>{const i=Be(t);i&&i<e.duration-10&&(e.currentTime=i)};e.localName===\"movi-player\"||(e.readyState>=1?a():e.addEventListener(\"loadedmetadata\",a,{once:!0})),e.addEventListener(\"timeupdate\",()=>{!e.paused&&Date.now()-n>4e3&&(n=Date.now(),$e(J(),e.currentTime,e.duration))}),e.addEventListener(\"ended\",()=>$e(J(),0,0))}async function $t(e,t,n,a){const i=m.poster||ce(t,!0),l=/\\.m3u8$/i.test(t.name);let s=H.player||\"movi\";s===\"movi\"&&(l||!window.VideoDecoder)&&(s=\"artplayer\");const p=t.mimeType&&t.mimeType.startsWith(\"video/\")&&!/matroska|x-msvideo|x-ms-wmv/.test(t.mimeType)?t.mimeType:\"video/mp4\",y=()=>C(\"https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js\");e.innerHTML='<div class=\"spinner\"></div>';const f=getComputedStyle(document.documentElement).getPropertyValue(\"--accent\").trim()||\"#2e90d1\",g=o=>{const r=o.play();r&&r.catch&&r.catch(()=>{})},h=await Oe(Ue(t),4e3,[]);if(a!==k)return;const T=(o,r=0)=>o.map((w,$)=>'<track kind=\"subtitles\" label=\"'+c(w.name)+'\" srclang=\"'+c(w.lang||\"und\")+'\" src=\"'+c(w.vtt)+'\"'+($===r?\" default\":\"\")+\">\").join(\"\"),P=(o,r)=>'<video id=\"'+o+'\" class=\"video\" playsinline controls preload=\"metadata\"'+(i?' poster=\"'+c(i)+'\"':\"\")+'><source src=\"'+c(n)+'\" type=\"'+(l?\"application/x-mpegURL\":c(p))+'\">'+T(r)+\"</video>\";if(s===\"artplayer\"){e.innerHTML='<div id=\"art\" class=\"art-box\"></div>';try{await Promise.all([C(\"https://cdn.jsdelivr.net/npm/artplayer@\"+(H.artplayer_version||\"5.4.0\")+\"/dist/artplayer.js\"),l?y():null])}catch{e.innerHTML=P(\"video\",[]);return}if(a!==k)return;const o=Object.assign(document.createElement(\"input\"),{type:\"file\",accept:\".srt,.vtt,.ass,.ssa\",hidden:!0});e.appendChild(o);const r=[[\"Small\",\"18px\"],[\"Medium\",\"24px\"],[\"Large\",\"32px\"],[\"Huge\",\"42px\"]],w=[];h.length&&w.push({name:\"subs\",width:260,html:\"Subtitle\",tooltip:h[0].name,icon:u(\"file\",\"sm\"),selector:[{html:\"Off\",off:!0},...h.map((v,M)=>({html:c(v.name),default:M===0,url:v.url,type:v.type}))],onSelect(v){return v.off?$.subtitle.show=!1:($.subtitle.switch(v.url,{name:v.html,type:v.type}),$.subtitle.show=!0),v.html}}),w.push({html:\"Subtitle size\",tooltip:\"Medium\",icon:u(\"file\",\"sm\"),selector:r.map(([v,M])=>({html:v,default:v===\"Medium\",px:M})),onSelect(v){return $.subtitle.style({fontSize:v.px}),v.html}}),w.push({html:\"Load subtitle from device\",icon:u(\"download\",\"sm\"),onClick(){return o.click(),\"Choose\\u2026\"}});const $=new window.Artplayer({container:\"#art\",url:n,poster:i,title:t.name,theme:f,volume:.8,type:l?\"m3u8\":\"\",lang:(navigator.language||\"en\").toLowerCase(),setting:!0,settings:w,playbackRate:!0,aspectRatio:!0,flip:!0,subtitleOffset:!0,pip:!0,screenshot:!0,fullscreen:!0,fullscreenWeb:!1,miniProgressBar:!0,mutex:!0,hotkey:!0,fastForward:!0,lock:!0,gesture:!0,autoOrientation:!0,playsInline:!0,airplay:!0,backdrop:!0,autoSize:!1,autoMini:!1,moreVideoAttr:{preload:\"metadata\"},subtitle:h.length?{url:h[0].url,type:h[0].type,name:h[0].name,escape:!0,encoding:\"utf-8\",style:{fontSize:\"24px\",textShadow:\"0 1px 3px #000, 0 0 6px #000\"}}:{},customType:{m3u8(v,M,x){if(window.Hls&&window.Hls.isSupported()){x.hls&&x.hls.destroy();const b=new window.Hls;b.loadSource(M),b.attachMedia(v),x.hls=b,x.on(\"destroy\",()=>b.destroy())}else v.src=M}}});o.addEventListener(\"change\",()=>{const v=o.files[0];if(!v)return;const M=(v.name.match(be)||[])[1]||\"srt\";$.subtitle.switch(URL.createObjectURL(v),{name:v.name,type:M.toLowerCase()===\"ssa\"?\"ass\":M.toLowerCase()}),$.subtitle.show=!0,$.notice.show=\"Subtitle: \"+v.name,o.value=\"\"}),$.on(\"ready\",()=>{ee($.video),g($)}),te(()=>$.destroy(!1));return}const D=h.length&&s!==\"jwplayer\"?await Oe(et(h),5e3,[]):[];if(a===k)if(s===\"movi\"){const o=\"https://cdn.jsdelivr.net/npm/movi-player@\"+(H.movi_version||\"0.4.1\")+\"/dist/\";try{await C(o+\"element.slim.global.js\")}catch{e.innerHTML=P(\"video\",D);return}if(a!==k)return;d(\".theater-top\")?.remove();const r=document.createElement(\"movi-player\"),w={class:\"art-box\",controls:\"\",playsinline:\"\",preload:\"auto\",wasmurl:o+\"movi.wasm\",fallback:\"native\",autoplay:\"\",showtitle:\"\",titlemode:\"both back\",theme:\"dark\",themecolor:f,subtitlepicker:\"\",thumb:\"\",persist:\"volume muted speed audiolang subtitlelang\",persistkey:\"gdi\"};for(const[b,_]of Object.entries(w))r.setAttribute(b,_);const $=(navigator.language||\"en\").slice(0,2).toLowerCase(),v=(b,_,ne)=>{const ae=Y(b.name),ie=m.poster||ce(b,!0),me=H.remember_position===!1?0:Be(J());r.setAttribute(\"title\",[ae.title,ae.episode,ae.sub].filter(Boolean).join(\" \\xB7 \")),ie?r.setAttribute(\"poster\",ie):r.removeAttribute(\"poster\"),me?r.setAttribute(\"startat\",me):r.removeAttribute(\"startat\");const q=_.findIndex(V=>!V.lang||V.lang.startsWith($));if(!ne){r.innerHTML=T(_,q),r.src=R(b.link);return}r.innerHTML=\"\",r.source({video:{src:R(b.link)},subtitles:_.map(V=>({src:V.vtt,lang:V.lang||\"und\",label:V.name,format:\"vtt\"}))}),q>=0&&r.addEventListener(\"loadeddata\",()=>r.selectSubtitleLang(_[q].lang||\"und\"),{once:!0})};v(t,D),ee(r),e.replaceChildren(r),r.addEventListener(\"back\",b=>{b.preventDefault(),Ae()}),te(()=>{r.pause(),r.remove()});const M=(await Q(\"video\").catch(()=>[])).filter(b=>A(b)!==\"m3u8\"),x=M.findIndex(b=>b.name===t.name);if(a!==k||x<0||M.length<2)return;Y(t.name).episode&&r.setAttribute(\"autoadvance\",\"5\"),r.playlist=M.map(b=>({title:Y(b.name).title,poster:ce(b)||void 0})),r.playlistIndex=x,r.addEventListener(\"itemchange\",async b=>{b.preventDefault();const _=M[b.detail.index];if(!_||_.name===ue(location.pathname.split(\"/\").pop()))return;H.remember_position!==!1&&!r.ended&&$e(J(),r.currentTime,r.duration),r.pause(),history.replaceState(history.state,\"\",_.href+\"&play=1\"),L=Ce(),W={key:location.pathname,file:_,t:Date.now()},F(_.name);const ne=await Oe(Ue(_).then(et),5e3,[]);a!==k||W.file!==_||(v(_,ne,!0),r.playlistIndex=b.detail.index,g(r))})}else s===\"videojs\"?(e.innerHTML='<video id=\"vjs\" class=\"video-js vjs-big-play-centered\" controls preload=\"metadata\"'+(i?' poster=\"'+c(i)+'\"':\"\")+'><source src=\"'+c(n)+'\" type=\"'+(l?\"application/x-mpegURL\":c(p))+'\">'+T(D)+\"</video>\",xe(\"https://vjs.zencdn.net/\"+H.videojs_version+\"/video-js.css\"),C(\"https://vjs.zencdn.net/\"+H.videojs_version+\"/video.min.js\").then(()=>{const o=window.videojs(\"vjs\",{playbackRates:[.5,.75,1,1.25,1.5,2],controlBar:{pictureInPictureToggle:!0}});te(()=>o.dispose()),o.ready(()=>{const r=o.tech(!0).el();ee(r),g(r)})})):s===\"dplayer\"?(e.innerHTML='<div id=\"dplayer\"></div>',xe(\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.css\"),(l?y():Promise.resolve()).then(()=>C(\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.js\")).then(()=>{const o=new window.DPlayer({container:d(\"#dplayer\"),screenshot:!0,hotkey:!0,playbackSpeed:[.5,.75,1,1.25,1.5,2],theme:f,video:{url:n,pic:i,type:l?\"hls\":\"auto\"},subtitle:D[0]?{url:D[0].vtt,type:\"webvtt\",fontSize:\"24px\"}:void 0});te(()=>o.destroy()),ee(o.video),g(o)})):s===\"jwplayer\"?(e.innerHTML='<div id=\"jw\"></div>',C(\"https://ssl.p.jwpcdn.com/player/v/\"+H.jwplayer_version+\"/jwplayer.js\").then(()=>window.jwplayer(\"jw\").setup({file:n,type:l?\"hls\":\"mp4\",image:i,width:\"100%\",height:\"100%\",autostart:!0,title:t.name,playbackRateControls:!0,tracks:h.filter(o=>o.type!==\"ass\").map((o,r)=>({file:o.url,label:o.name,kind:\"captions\",default:r===0}))}))):s===\"native\"?(e.innerHTML=P(\"video\",D),ee(d(\"#video\")),g(d(\"#video\"))):(e.innerHTML=P(\"plyr\",D),ee(d(\"#plyr\")),g(d(\"#plyr\")),xe(\"https://cdn.plyr.io/\"+H.plyr_io_version+\"/plyr.css\"),C(\"https://cdn.plyr.io/\"+H.plyr_io_version+\"/plyr.polyfilled.js\").then(()=>{a===k&&te((o=>()=>o.destroy())(new window.Plyr(\"#plyr\",{keyboard:{focused:!0,global:!0},settings:[\"captions\",\"quality\",\"speed\",\"loop\"],controls:[\"play-large\",\"rewind\",\"play\",\"fast-forward\",\"progress\",\"current-time\",\"duration\",\"mute\",\"volume\",\"captions\",\"settings\",\"pip\",\"airplay\",\"fullscreen\"],captions:{active:D.length>0,update:!0,language:\"auto\"},speed:{selected:1,options:[.5,.75,1,1.25,1.5,2]}})))}).catch(()=>{}))}async function kt(e,t,n,a){const i=m.audioposter?`<img src=\"${c(m.audioposter)}\" alt=\"\">`:u(\"audio\");e.innerHTML=`<div class=\"audio\">\n  <div class=\"audio-cover\">${i}</div>\n  <div class=\"audio-main\">\n    <div class=\"audio-name\" id=\"audio-name\">${c(t.name)}</div>\n    <audio id=\"audio\" controls preload=\"metadata\" src=\"${c(n)}\"></audio>\n  </div>\n</div><ol class=\"playlist\" id=\"playlist\" hidden></ol>`;const l=d(\"#audio\");let s=[];try{s=await Q(\"audio\")}catch{return}if(a!==k||s.length<2)return;let p=s.findIndex(h=>h.name===t.name);const y=d(\"#playlist\"),f=()=>{y.innerHTML=s.map((h,T)=>`<li class=\"${T===p?\"active\":\"\"}\" data-i=\"${T}\">${u(T===p?\"play\":\"audio\",\"sm\")}<span>${c(h.name)}</span><span class=\"muted\">${c(z(h.size))}</span></li>`).join(\"\")},g=h=>{p=h,l.src=R(s[h].link),d(\"#audio-name\").textContent=s[h].name,history.replaceState(null,\"\",s[h].href),F(s[h].name),l.play().catch(()=>{}),f()};y.hidden=!1,f(),y.addEventListener(\"click\",h=>{const T=h.target.closest(\"li\");T&&g(+T.dataset.i)}),l.addEventListener(\"ended\",()=>{p<s.length-1&&g(p+1)})}async function Lt(e,t,n,a){e.classList.add(\"media\"),e.innerHTML=`<figure class=\"image-view\">\n  <button class=\"nav-btn prev\" hidden title=\"Previous (\\u2190)\">${u(\"left\")}</button>\n  <img id=\"img\" src=\"${c(n)}&inline=true\" alt=\"${c(t.name)}\">\n  <button class=\"nav-btn next\" hidden title=\"Next (\\u2192)\">${u(\"right\")}</button>\n</figure>`,d(\"#img\").addEventListener(\"click\",f=>f.target.classList.toggle(\"zoom\"));let i=[];try{i=await Q(\"image\")}catch{return}if(a!==k||i.length<2)return;const l=i.findIndex(f=>f.name===t.name),s=i[l-1],p=i[l+1];if(s){const f=d(\".nav-btn.prev\");f.hidden=!1,f.onclick=()=>j(s.href,!0)}if(p){const f=d(\".nav-btn.next\");f.hidden=!1,f.onclick=()=>j(p.href,!0)}const y=f=>{if(a!==k)return document.removeEventListener(\"keydown\",y);/INPUT|TEXTAREA/.test(document.activeElement?.tagName)||(f.key===\"ArrowLeft\"&&s&&j(s.href,!0),f.key===\"ArrowRight\"&&p&&j(p.href,!0))};document.addEventListener(\"keydown\",y),[s,p].forEach(f=>{f&&(new Image().src=R(f.link)+\"&inline=true\")})}function Mt(e,t,n){e.classList.add(\"media\"),e.innerHTML=`<iframe class=\"pdf\" src=\"${c(n)}&inline=true\" title=\"${c(t.name)}\"></iframe>`}async function xt(e,t,n,a){if((+t.size||0)>2*1024*1024){e.innerHTML=G(\"code\",\"File too large to preview\",\"Files over 2 MB must be downloaded.\");return}e.innerHTML='<div class=\"spinner\"></div>';try{const l=await fetch(Me(t.link));if(!l.ok)throw new Error(\"Could not load the file (\"+l.status+\")\");const s=await l.text();if(a!==k)return;const p=A(t);if(p===\"md\"||p===\"markdown\")e.innerHTML='<div class=\"markdown\" id=\"md\"></div>',await Je(d(\"#md\"),s);else{const y=s.replace(/\\r\\n?/g,`\n`).replace(/\\n$/,\"\").split(`\n`);e.innerHTML=`<pre class=\"code\"><code>${y.map(f=>`<span class=\"ln\">${c(f)||\" \"}</span>`).join(\"\")}</code></pre>`}}catch(l){a===k&&(e.innerHTML=Z(l))}}const de={entries:[],mount(){const e=document.createElement(\"details\");e.className=\"debug\",e.innerHTML=`<summary>${u(\"bug\",\"sm\")}Debug <span class=\"badge\" id=\"dbg-n\">0</span></summary><div id=\"dbg-log\"></div>`,document.body.appendChild(e);const t=window.fetch.bind(window);window.fetch=async(n,a)=>{const i=typeof n==\"string\"?n:n.url,l=performance.now();try{const s=await t(n,a);return de.add(s.ok?\"ok\":\"err\",`${a?.method||\"GET\"} ${i} \\u2192 ${s.status} (${Math.round(performance.now()-l)} ms)`),s}catch(s){throw de.add(\"err\",`${i} failed: ${s.message}`),s}},window.addEventListener(\"error\",n=>de.add(\"err\",n.message)),window.addEventListener(\"unhandledrejection\",n=>de.add(\"err\",String(n.reason)))},add(e,t){this.entries.push(`<div class=\"dbg ${e}\"><time>${new Date().toLocaleTimeString()}</time>${c(t)}</div>`);const n=d(\"#dbg-log\");n&&(n.innerHTML=this.entries.slice(-200).join(\"\"),n.scrollTop=n.scrollHeight);const a=d(\"#dbg-n\");a&&(a.textContent=this.entries.length)}},Tt=document.getElementById(\"app\"),qe=[];function te(e){qe.push(e)}function pe(){for(k++;qe.length;)try{qe.pop()()}catch{}L=Ce(),je(),K(!1),rt();const e={home:We,list:ct,search:dt,file:ht};try{(e[L.page]||We)()}catch(t){O().innerHTML=Z(t)}}function tt(){ot(),pe()}document.readyState===\"loading\"?document.addEventListener(\"DOMContentLoaded\",tt):tt()})();\n","css":":root{--accent: #2e90d1;--radius: 14px;--radius-sm: 10px;--font: ui-sans-serif, system-ui, -apple-system, \"Segoe UI Variable Text\", \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif;--mono: ui-monospace, SFMono-Regular, Menlo, Consolas, \"Liberation Mono\", monospace;--ease: cubic-bezier(.2, .8, .2, 1);--bg: #fbfbfc;--surface: #ffffff;--surface-2: #f2f3f5;--surface-hover: #f5f6f7;--border: #e8e9ec;--text: #1d1f23;--muted: #6b6f77;--shadow: 0 1px 2px rgba(20, 22, 26, .04);--shadow-lg: 0 12px 32px rgba(20, 22, 26, .12);--topbar: rgba(251, 251, 252, .82);--accent-soft: color-mix(in srgb, var(--accent) 11%, transparent);--accent-text: color-mix(in srgb, var(--accent) 72%, #000);color-scheme:light}:root[data-theme=dark]{--bg: #1b1c1f;--surface: #232528;--surface-2: #2b2d31;--surface-hover: #27292d;--border: #34373c;--text: #eeeff1;--muted: #a3a7ae;--shadow: 0 1px 2px rgba(0, 0, 0, .16);--shadow-lg: 0 14px 36px rgba(0, 0, 0, .34);--topbar: rgba(27, 28, 31, .82);--accent-soft: color-mix(in srgb, var(--accent) 20%, transparent);--accent-text: color-mix(in srgb, var(--accent) 62%, #fff);color-scheme:dark}*,*:before,*:after{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;min-height:100vh;display:flex;flex-direction:column;font:14px/1.5 var(--font);color:var(--text);background:var(--bg);-webkit-font-smoothing:antialiased}#app{display:contents}a{color:inherit;text-decoration:none}button,input,select{font:inherit;color:inherit}h1,h2,h3{margin:0;letter-spacing:-.01em}[hidden]{display:none!important}.muted{color:var(--muted)}.container{width:100%;max-width:1240px;margin:0 auto;padding:0 24px}main.container{flex:1;padding-top:24px;padding-bottom:40px}::selection{background:var(--accent-soft)}.i{width:18px;height:18px;flex:none}.i.sm{width:15px;height:15px}[class*=t-].i,.tile-media{color:var(--muted)}.i.t-folder{color:var(--accent)}.t-folder path{fill:color-mix(in srgb,var(--accent) 16%,transparent)}.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--text);font-weight:500;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s,transform .1s,box-shadow .15s}.btn:hover{background:var(--surface-hover)}.btn:active{transform:translateY(1px)}.btn:focus-visible,.input:focus-visible,.check:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.btn:disabled{opacity:.6;cursor:progress}.btn-primary{background:var(--text);border-color:transparent;color:var(--bg)}.btn-primary:hover{background:color-mix(in srgb,var(--text) 86%,var(--bg))}.btn-ghost{background:transparent;border-color:transparent}.btn-ghost:hover{background:var(--surface-2)}.btn-ghost.active{background:var(--surface-2);color:var(--text)}.btn-icon{width:36px;padding:0}.btn-sm{height:32px;padding:0 10px;font-size:13px}.btn-sm.btn-icon{width:32px}.btn-block{width:100%}.input,.field input{width:100%;height:40px;padding:0 12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);outline:none;transition:border-color .15s,box-shadow .15s}.input:focus,.field input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}.check{width:16px;height:16px;margin:0;accent-color:var(--accent);cursor:pointer}kbd{font:500 11px var(--mono);padding:2px 6px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);color:var(--muted)}.topbar{position:relative;z-index:30;background:var(--topbar);backdrop-filter:saturate(180%) blur(14px);-webkit-backdrop-filter:saturate(180%) blur(14px)}body.fixed-header .topbar{position:sticky;top:0}.topbar-inner{max-width:1240px;margin:0 auto;height:64px;padding:0 24px;display:flex;align-items:center;gap:12px}.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15.5px;min-width:0;flex:none}.brand-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}.brand-mark{width:30px;height:30px;border-radius:9px;flex:none;background:var(--accent);position:relative}.brand-mark:after{content:\"\";position:absolute;inset:8px 7px;border-radius:3px;background:#fffffff2;clip-path:polygon(0 0,40% 0,52% 18%,100% 18%,100% 100%,0 100%)}.search{flex:1;max-width:520px;margin-left:auto;position:relative;display:flex;align-items:center;height:40px;padding:0 10px 0 12px;gap:8px;border:1px solid transparent;border-radius:12px;background:var(--surface-2);transition:border-color .15s,box-shadow .15s,background .15s}.search:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft);background:var(--surface)}.search>.i{color:var(--muted)}.search input{flex:1;min-width:0;border:0;outline:0;background:transparent;height:100%}.search input::-webkit-search-cancel-button{display:none}.search:focus-within kbd{display:none}.top-actions{display:flex;align-items:center;gap:4px}.drive-btn{max-width:240px}.drive-name{overflow:hidden;text-overflow:ellipsis}.progress{position:absolute;left:0;bottom:-1px;height:2px;width:0;background:var(--accent);opacity:0;transition:opacity .3s}.progress.on{opacity:1;width:100%;animation:progress 1.2s var(--ease) infinite}@keyframes progress{0%{transform:scaleX(0);transform-origin:left}50%{transform:scaleX(1);transform-origin:left}51%{transform-origin:right}to{transform:scaleX(0);transform-origin:right}}.menu{position:relative}.menu-pop{position:absolute;top:calc(100% + 6px);left:0;min-width:220px;max-height:60vh;overflow:auto;padding:6px;border:1px solid var(--border);border-radius:12px;background:var(--surface);box-shadow:var(--shadow-lg);opacity:0;transform:translateY(-4px) scale(.98);pointer-events:none;transition:opacity .15s,transform .15s var(--ease);z-index:40}.menu-pop.right{left:auto;right:0}.menu.open .menu-pop{opacity:1;transform:none;pointer-events:auto}.menu-item{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;white-space:nowrap}.menu-item:hover{background:var(--surface-2)}.menu-item.active{background:var(--accent-soft);color:var(--accent-text)}.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow)}.crumbs{display:flex;align-items:center;flex-wrap:wrap;gap:2px;margin-bottom:14px;font-size:13.5px}.crumb{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:8px;color:var(--muted);max-width:260px}.crumb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}a.crumb:hover{background:var(--surface-2);color:var(--text)}.crumb.current{color:var(--text);font-weight:600}.crumbs .sep{width:14px;height:14px;color:var(--muted);opacity:.6}.hero{padding:40px 0 26px}.hero h1{font-size:clamp(26px,3.4vw,34px);font-weight:650;letter-spacing:-.022em}.hero p{margin:6px 0 0}.drive-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.drive-card{display:flex;align-items:center;gap:14px;padding:18px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow);transition:transform .18s var(--ease),border-color .18s,box-shadow .18s}.drive-card:hover{background:var(--surface-hover)}.drive-card-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:var(--accent-soft);color:var(--accent-text)}.drive-card-icon .i{width:22px;height:22px}.drive-card-name{flex:1;font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.drive-card .chev{color:var(--muted);transition:transform .18s}.drive-card:hover .chev{transform:translate(3px);color:var(--accent)}.page-head{margin:6px 0 16px}.page-head h1{font-size:22px;font-weight:700}.toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}.toolbar-right{display:flex;align-items:center;gap:8px}.filter{display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;flex:1;max-width:320px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.filter:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}.filter .i{color:var(--muted)}.filter input{border:0;outline:0;background:transparent;flex:1;min-width:0}.count{font-size:13px;white-space:nowrap}.select{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 4px 0 10px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--muted)}.select select{border:0;background:transparent;outline:0;height:100%;color:var(--text);cursor:pointer;padding-right:4px}.select select option{background:var(--surface)}.segmented{display:inline-flex;padding:2px;gap:2px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.segmented .btn{height:30px;width:32px;border-radius:7px}.listing.card{background:transparent;border:0;border-radius:0;box-shadow:none}.list-head,.row{display:grid;grid-template-columns:22px minmax(0,1fr) 90px 110px 76px;align-items:center;gap:12px 18px;padding:0 12px}.list-head{height:38px;font-size:12.5px;color:var(--muted);border-bottom:1px solid var(--border)}.row{min-height:56px;border-bottom:1px solid color-mix(in srgb,var(--border) 65%,transparent);transition:background .12s}.row:hover{background:var(--surface-hover)}.row.selected{background:var(--accent-soft)}.row-name{display:flex;align-items:center;gap:12px;min-width:0;padding:12px 0;font-weight:500}.row-name span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row-name .i{width:20px;height:20px}.col-size,.col-date{font-size:13px;white-space:nowrap}.col-size{text-align:right}.row-acts{display:flex;justify-content:flex-end;gap:2px;opacity:0;transition:opacity .12s}.row:hover .row-acts,.row:focus-within .row-acts{opacity:1}.act{width:32px;height:32px;color:var(--muted)}.act:hover{color:var(--text)}.listing.grid #items{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:22px 18px;padding-top:4px}.tile{position:relative;display:flex;flex-direction:column;min-width:0}.tile-media{position:relative;display:grid;place-items:center;aspect-ratio:16 / 10;border-radius:12px;background:var(--surface-2);overflow:hidden;transition:filter .18s}.tile.selected .tile-media{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--accent)}.tile-media>.i{width:34px;height:34px;opacity:.8}.tile-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .4s var(--ease)}.tile:hover .tile-media img{transform:scale(1.03)}.tile-play{position:absolute;display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:#141518b8;color:#fff;opacity:0;transition:opacity .18s}.tile:hover .tile-play,.tile:focus-within .tile-play{opacity:1}.tile-play .i{width:17px;height:17px;fill:#fff;margin-left:2px}.tile-body{display:grid;grid-template-columns:minmax(0,1fr);gap:2px;padding:9px 2px 0}.tile-name{font-weight:500;font-size:13.5px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}.tile.folder{flex-direction:row;align-items:center;background:var(--surface);border:1px solid var(--border);border-radius:12px}.tile.folder:hover{background:var(--surface-hover)}.tile.folder{align-self:start}.tile.folder+.tile:not(.folder){grid-column-start:1}.tile.folder .tile-media{aspect-ratio:auto;width:40px;height:40px;margin:11px 0 11px 12px;border-radius:10px;background:transparent;flex:none}.tile.folder .tile-media>.i{width:24px;height:24px;opacity:1}.tile.folder .tile-body{flex:1;min-width:0;padding:10px 12px 10px 8px}.tile-meta{font-size:12px;color:var(--muted);min-height:18px}.tile-acts{position:absolute;top:8px;right:8px;display:flex;gap:4px;opacity:0;transition:opacity .15s}.tile:hover .tile-acts,.tile:focus-within .tile-acts{opacity:1}.tile-acts .act{background:var(--surface);box-shadow:var(--shadow);color:var(--text)}.tile .check{position:absolute;top:10px;left:10px;z-index:2;width:18px;height:18px;opacity:0;transition:opacity .15s}.tile:hover .check,.tile .check:checked,.tile .check:focus-visible{opacity:1}.empty{display:flex;flex-direction:column;align-items:center;text-align:center;padding:56px 20px;gap:8px;color:var(--muted);grid-column:1 / -1}.empty .i{width:40px;height:40px;opacity:.6;margin-bottom:6px}.empty h3{color:var(--text);font-size:16px}.empty p{margin:0 0 8px;max-width:420px}.skeleton{display:contents}.sk-row{display:grid;grid-template-columns:22px 1fr 100px 130px;gap:12px;align-items:center;height:56px;padding:0 12px}.sk-row span{height:12px;border-radius:6px;background:linear-gradient(90deg,var(--surface-2),var(--surface-hover),var(--surface-2));background-size:200% 100%;animation:shimmer 1.2s linear infinite}.sk-row span:first-child{width:20px;height:20px}.listing.grid .sk-row{display:block;height:auto;aspect-ratio:16 / 10;border-radius:12px;padding:0;overflow:hidden}.listing.grid .sk-row span{display:block;height:100%;width:100%;border-radius:0}.listing.grid .sk-row span+span{display:none}@keyframes shimmer{to{background-position:-200% 0}}.spinner{width:28px;height:28px;margin:48px auto;border-radius:50%;border:3px solid var(--border);border-top-color:var(--accent);animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}.password-form{display:flex;flex-direction:column;align-items:center;gap:12px;padding:48px 20px;max-width:340px;margin:0 auto;text-align:center}.password-form>.i{width:34px;height:34px;color:var(--accent)}.alert{padding:10px 12px;border-radius:var(--radius-sm);font-size:13.5px}.alert-error{background:color-mix(in srgb,#ef4444 12%,transparent);color:#ef4444;border:1px solid color-mix(in srgb,#ef4444 30%,transparent)}.markdown{padding:22px 26px;margin:0 0 14px;line-height:1.7;overflow-wrap:anywhere}#readme-md{margin:14px 0 0}.markdown>:first-child{margin-top:0}.markdown>:last-child{margin-bottom:0}.markdown h1,.markdown h2,.markdown h3{margin:1.2em 0 .5em}.markdown a{color:var(--accent-text);text-decoration:underline;text-underline-offset:2px}.markdown img{max-width:100%;border-radius:8px}.markdown code{font-family:var(--mono);font-size:.9em;padding:2px 6px;border-radius:6px;background:var(--surface-2)}.markdown pre{padding:14px;border-radius:10px;background:var(--surface-2);overflow:auto}.markdown pre code{padding:0;background:none}.markdown blockquote{margin:0;padding-left:14px;border-left:3px solid var(--border);color:var(--muted)}.markdown table{border-collapse:collapse}.markdown th,.markdown td{border:1px solid var(--border);padding:6px 10px}.viewer{overflow:hidden}.viewer-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 20px;border-bottom:1px solid var(--border);flex-wrap:wrap}.viewer-title{display:flex;align-items:center;gap:14px;min-width:0;flex:1 1 320px}.viewer-title>.i{width:24px;height:24px}.viewer-title>div{min-width:0}.viewer-title h1{font-size:17px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.viewer-title p{margin:2px 0 0;font-size:13px}.viewer-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.viewer-body{padding:20px}.viewer-body.media{padding:0}.video,.video-js,.art-box{display:block;width:100%;aspect-ratio:16 / 9;background:#000}.plyr{--plyr-color-main: var(--accent)}.image-view{position:relative;margin:0;display:grid;place-items:center;min-height:300px;background:repeating-conic-gradient(#0000 0 25%,color-mix(in srgb,var(--text) 3%,transparent) 0 50%) 0 0 / 22px 22px,var(--surface-2)}.image-view img{display:block;max-width:100%;max-height:78vh;object-fit:contain;cursor:zoom-in}.image-view img.zoom{max-height:none;cursor:zoom-out}.nav-btn{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;display:grid;place-items:center;background:#1415188c;color:#fff;cursor:pointer;backdrop-filter:blur(6px);transition:background .15s}.nav-btn:hover{background:#141518cc}.nav-btn.prev{left:14px}.nav-btn.next{right:14px}.pdf{display:block;width:100%;height:80vh;border:0;background:#fff}.code{margin:0;max-height:75vh;overflow:auto;font:13px/1.6 var(--mono);background:var(--surface-2);border-radius:10px;padding:14px 0;counter-reset:ln}.code .ln{display:block;padding:0 16px 0 0;white-space:pre}.code .ln:before{counter-increment:ln;content:counter(ln);display:inline-block;width:48px;padding-right:14px;margin-right:14px;text-align:right;color:var(--muted);opacity:.6;border-right:1px solid var(--border);user-select:none}.audio{display:flex;align-items:center;gap:28px;padding:12px 8px}.audio-cover{width:176px;height:176px;flex:none;display:grid;place-items:center;border-radius:14px;overflow:hidden;background:var(--surface-2);color:var(--muted)}.audio-cover .i{width:52px;height:52px;stroke-width:1.4}.audio-cover img{width:100%;height:100%;object-fit:cover}.audio-main{flex:1;min-width:0}.audio-name{font-weight:600;font-size:20px;letter-spacing:-.01em;margin-bottom:18px;overflow-wrap:anywhere}.audio audio{width:100%}.playlist{list-style:none;margin:20px 0 0;padding:6px;border:1px solid var(--border);border-radius:var(--radius-sm);max-height:360px;overflow:auto}.playlist li{display:grid;grid-template-columns:18px 1fr auto;gap:10px;align-items:center;padding:8px 10px;border-radius:8px;cursor:pointer}.playlist li span:nth-child(2){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.playlist li:hover{background:var(--surface-2)}.playlist li.active{background:var(--accent-soft);color:var(--accent-text);font-weight:600}.film{position:relative}body:has(.film-backdrop) .topbar{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}body:has(.film-backdrop){overflow-x:clip}.film-backdrop{position:absolute;z-index:-1;top:-88px;left:50%;width:100vw;height:min(68vh,620px);transform:translate(-50%);overflow:hidden;pointer-events:none;-webkit-mask-image:linear-gradient(#000 20%,transparent);mask-image:linear-gradient(#000 20%,transparent)}.film-backdrop img{width:100%;height:100%;object-fit:cover;object-position:50% 25%;filter:blur(28px) saturate(1.1);transform:scale(1.12);opacity:.42}.film-main{display:grid;grid-template-columns:minmax(0,460px) minmax(0,1fr);gap:40px;align-items:center;padding:clamp(16px,5vh,56px) 0 clamp(28px,6vh,64px)}.film-poster{position:relative;display:grid;place-items:center;aspect-ratio:16 / 9;border-radius:14px;overflow:hidden;background:var(--surface-2);color:var(--muted);box-shadow:var(--shadow-lg)}.film-poster>.i{width:48px;height:48px;stroke-width:1.4}.film-poster:has(.film-play)>.i{display:none}.film-poster img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.film-play{position:absolute;display:grid;place-items:center;width:68px;height:68px;border-radius:50%;background:#141518a8;color:#fff;transition:transform .2s var(--ease),background .2s}.film-play .i{width:25px;height:25px;fill:#fff;margin-left:3px}.film-poster:hover .film-play{transform:scale(1.06);background:#141518d9}.film h1{font-size:clamp(26px,3.4vw,40px);font-weight:650;letter-spacing:-.025em;line-height:1.14;overflow-wrap:anywhere;text-wrap:balance}.film-sub{margin:6px 0 0;font-size:16px}.film-facts{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:14px 0 0;color:var(--muted);font-size:14px}.film-facts b{font-weight:500;font-size:12px;padding:1px 7px;border:1px solid color-mix(in srgb,var(--muted) 45%,transparent);border-radius:5px}.film-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:26px}.film-actions .btn{height:42px;border-radius:11px}.film-actions .btn-primary{padding:0 22px;font-weight:600}.film-actions .btn-primary.play .i{fill:currentColor;width:15px;height:15px}.film-file{margin:22px 0 0;font-size:12.5px;color:var(--muted);overflow-wrap:anywhere}.film-note{margin:8px 0 0;font-size:12.5px;color:var(--muted)}.film-more h2{font-size:17px;font-weight:600;margin-bottom:14px}.film-row{display:grid;grid-auto-flow:column;grid-auto-columns:224px;gap:18px;overflow-x:auto;padding:4px 4px 14px;margin:0 -4px;scroll-snap-type:x proximity;scrollbar-width:thin}.film-row .tile{scroll-snap-align:start}.film-row .tile-media{aspect-ratio:16 / 9}body.theater-on{overflow:hidden}body.theater-on .topbar,body.theater-on .footer,body.theater-on .quota{display:none}.theater{position:fixed;inset:0;z-index:80;background:#000;color:#fff}.theater>.stage{position:absolute;inset:0;display:grid;isolation:isolate}.theater>.stage>*{grid-area:1 / 1;min-width:0;min-height:0}.theater .art-box,.theater .video,.theater .video-js,.theater .plyr,.theater .plyr__video-wrapper,.theater .dplayer{width:100%;height:100%;aspect-ratio:auto;max-height:none}.theater .spinner{place-self:center;border-color:#fff3;border-top-color:#fff}.theater .empty{align-self:center;color:#c9ccd1}.theater .empty h3{color:#fff}.theater-top{position:absolute;z-index:5;inset:0 0 auto;display:flex;align-items:center;gap:10px;padding:18px 22px 46px;background:linear-gradient(rgba(0,0,0,.7),transparent);pointer-events:none;transition:opacity .25s}.theater-top .btn{pointer-events:auto;color:#fff;width:42px;height:42px;border-radius:50%}.theater-top .btn:hover{background:#ffffff24}.theater-top .btn .i{width:24px;height:24px}.theater-top span{font-size:18px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.theater.idle{cursor:none}.theater.idle .theater-top{opacity:0}.theater.idle .theater-top .btn{pointer-events:none}.selbar{position:fixed;left:50%;bottom:22px;transform:translate(-50%);z-index:50;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 16px;border:1px solid var(--border);border-radius:14px;background:var(--surface);box-shadow:var(--shadow-lg);animation:pop .2s var(--ease)}.selbar #sel-count{font-weight:600;font-size:13.5px}@keyframes pop{0%{opacity:0;transform:translate(-50%,8px)}}#toasts{position:fixed;right:20px;bottom:20px;z-index:60;display:flex;flex-direction:column;gap:8px}.toast{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:var(--text);color:var(--bg);font-weight:500;box-shadow:var(--shadow-lg);animation:toast-in .25s var(--ease)}.toast.ok .i{color:#22c55e}.toast.error .i{color:#ef4444}.toast.out{opacity:0;transform:translateY(6px);transition:.25s}@keyframes toast-in{0%{opacity:0;transform:translateY(8px)}}.quota{margin:0 0 20px;font-size:12.5px;color:var(--muted)}.quota-bar{height:6px;margin-top:6px;border-radius:6px;background:var(--surface-2);overflow:hidden}.quota-bar span{display:block;height:100%;background:var(--accent);border-radius:inherit;transition:width .5s var(--ease)}.quota.warn .quota-bar span{background:#ef4444}.footer{font-size:12.5px;color:var(--muted)}body.fixed-footer .footer{position:sticky;bottom:0;background:var(--topbar);backdrop-filter:blur(14px)}.footer-inner{display:flex;justify-content:space-between;gap:12px;padding-top:18px;padding-bottom:18px;flex-wrap:wrap}.footer a:hover{color:var(--text)}.debug{position:fixed;left:16px;bottom:16px;z-index:55;max-width:min(640px,calc(100vw - 32px));background:#0d1117;color:#c9d1d9;border:1px solid #30363d;border-radius:12px;font:12px var(--mono);box-shadow:var(--shadow-lg)}.debug summary{display:flex;align-items:center;gap:8px;padding:8px 12px;cursor:pointer;list-style:none}.debug .badge{background:#1f6feb;color:#fff;border-radius:10px;padding:0 7px}#dbg-log{max-height:280px;overflow:auto;padding:0 12px 10px}.dbg{padding:3px 0;border-top:1px solid #21262d;word-break:break-all}.dbg time{color:#6e7681;margin-right:8px}.dbg.err{color:#ff7b72}.dbg.ok{color:#7ee787}body.auth{display:grid;place-items:center;padding:24px}.auth-card{width:100%;max-width:380px;padding:32px 28px;background:var(--surface);border:1px solid var(--border);border-radius:18px;display:flex;flex-direction:column;gap:16px}.auth-card.center{text-align:center;align-items:center}.auth-card h1{font-size:20px}.auth-card.setup{max-width:480px}.auth-card.setup ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}.auth-card.setup ul span{display:block;font-size:13px}.auth-card.setup code{font-weight:600}.auth-card.setup ol{margin:0;padding-left:20px;font-size:14px;line-height:1.7}.auth-card p{margin:0}.auth-brand{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}.auth-brand .brand-mark{width:44px;height:44px;border-radius:13px}.auth-brand .brand-mark:after{inset:12px 10px}.auth-brand p{color:var(--muted)}.stack{display:flex;flex-direction:column;gap:12px}.field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:500}.divider{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12px}.divider:before,.divider:after{content:\"\";flex:1;height:1px;background:var(--border)}@media(max-width:860px){.film-main{grid-template-columns:minmax(0,1fr);gap:24px;padding-top:8px}.film-poster{max-width:560px}.list-head,.row{grid-template-columns:22px minmax(0,1fr) 80px 72px}.col-date{display:none}.row-acts{opacity:1}.row-acts .act:not([data-act]){display:none}.drive-btn .drive-name,.search kbd{display:none}}@media(max-width:600px){.container,.topbar-inner{padding-left:16px;padding-right:16px}.row,.list-head{padding:0 4px}.brand-name{display:none}.list-head,.row{grid-template-columns:22px minmax(0,1fr) 40px;gap:8px}.list-head .col-size,.row .col-size{display:none}.toolbar .filter{max-width:none;flex-basis:100%}.toolbar-right{width:100%;justify-content:space-between}.count{display:none}.listing.grid #items{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.tile-acts{opacity:1}.viewer-head{padding:14px}.viewer-actions{width:100%}.viewer-actions .btn-primary{flex:1}.audio{flex-direction:column;text-align:center}.film-actions .play{flex:1 0 100%}.film-row{grid-auto-columns:176px;gap:14px}.pdf{height:70vh}}@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01ms!important;transition-duration:.01ms!important}}\n"}; // embedded UI, built 2026-12-30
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
const DEFAULT_FAVICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#2e90d1"/><path d="M8 11.5A2.5 2.5 0 0 1 10.5 9h4l2 2.5h5A2.5 2.5 0 0 1 24 14v6.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 8 20.5z" fill="#fff"/></svg>');

function assetUrl(kind) {
  return `/__gdi/${GDI_ASSETS ? GDI_ASSETS.hash : 'dev'}/app.${kind}`;
}

function themeBoot() {
  return `<script>(function(){try{var u=localStorage.getItem('gdi-theme'),t=(u==='dark'||u==='light')?u:String(${safeJSON(uiConfig.theme || 'auto')}).toLowerCase();if(['dark','darkly','cyborg','slate','solar','superhero','vapor','quartz'].indexOf(t)>=0)t='dark';else if(t!=='auto')t='light';if(t==='auto')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;document.documentElement.style.setProperty('--accent',${safeJSON(uiConfig.accent_color || '#2e90d1')});}catch(e){}})();</script>`;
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
${authConfig.roots.some(r => r.id === 'root') ? '<p class="muted">The site will list all of My Drive. To share only one folder, also set <code>DRIVE_ID</code> to its ID.</p>' : ''}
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

async function thumbnail(gd, id, request, size) {
  const cache = caches.default;
  const cacheKey = new Request(new URL(request.url).origin + '/__thumb/' + size + '/' + gd.order + '/' + id);
  const hit = await cache.match(cacheKey);
  if (hit) return hit;
  const meta = await gd.apiJSON('/files/' + id, { fields: 'thumbnailLink', supportsAllDrives: true });
  if (!meta?.thumbnailLink) return new Response(null, { status: 404 });
  const img = await fetch(meta.thumbnailLink.replace(/=s\d+$/, '=s' + size), { headers: await gd.headers() });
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
    const thumb = url.searchParams.get('thumb');
    if (thumb === '1' || thumb === '2') return thumbnail(gd, p.i, request, thumb === '2' ? 1600 : 400); // tile, or video page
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
