// Google Drive Index (GDI) v3.3.0 · build daf5e6a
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
  "version": "3.3.0", // do not edit
  "debug_mode": false, // show a request log panel at the bottom of the page
  "logo_image": false, // true: logo_link_name is an image URL; false: it is text
  "logo_height": "28px",
  "logo_width": "",
  "logo_link_name": "", // logo image URL or text; empty uses siteName
  "favicon": "", // favicon URL; empty uses the built-in icon
  "default_view": "list", // "list" | "grid"; folders of films and series open as posters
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
  "allow_selecting_files": true, // select files and folders to play, download or copy together
  "second_domain_for_dl": false, // send downloads through domains_for_dl instead of this domain
  "poster": "", // default video poster URL
  "audioposter": "", // default audio cover URL
  "render_head_md": true, // show HEAD.md above folder listings
  "render_readme_md": true, // show README.md below folder listings
  "downloaddomain": domain_for_dl, // do not edit
  "show_logout_button": true, // only shown when login is enabled
  "show_quota": false, // show the Drive storage bar
  "movie_info": envBool('MOVIE_INFO', true), // look up posters, IMDb ratings, cast and plots for films and series (sends their titles to Cinemeta, a free service)
  "home_rows": true, // show "Continue watching" and "Recently added" at the top of each drive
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

const GDI_VERSION = '3.3.0';
const GDI_BUILD = 'daf5e6a'; // short fingerprint of this code, set by the build script
const GDI_ASSETS = {"hash":"dad983cc76","js":"(()=>{\"use strict\";const Z=window.__GDI||{},x=Z.ui||{},te=Z.player||{},oe=Z.drives||[],u=(e,n=document)=>n.querySelector(e),re=(e,n=document)=>Array.from(n.querySelectorAll(e)),c=e=>String(e??\"\").replace(/[&<>\"']/g,n=>({\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"})[n]),yt=e=>new Promise(n=>setTimeout(n,e)),ze=e=>{try{return decodeURIComponent(e)}catch{return e}},Se=(e,n)=>`${e.toLocaleString()} ${n}${e===1?\"\":\"s\"}`;function ne(e){const n=Number(e);if(!isFinite(n)||n<0||e===void 0||e===null||e===\"\")return\"\";const t=[\"B\",\"KB\",\"MB\",\"GB\",\"TB\",\"PB\"];let a=0,i=n;for(;i>=1024&&a<t.length-1;)i/=1024,a++;return(a===0?i:i.toFixed(i<10?2:1))+\" \"+t[a]}const An=new Intl.DateTimeFormat(void 0,{year:\"numeric\",month:\"short\",day:\"numeric\"}),On=new Intl.DateTimeFormat(void 0,{dateStyle:\"medium\",timeStyle:\"short\"}),at=(e,n)=>{if(!e)return\"\";const t=new Date(e);return isNaN(t)?\"\":(n?On:An).format(t)},le=e=>(x.second_domain_for_dl&&x.downloaddomain?x.downloaddomain:location.origin)+e,Qt=e=>location.origin+e,wt=e=>Qt(e)+\"&preview=1\";function ae(e){return ae.cache=ae.cache||{},ae.cache[e]||(ae.cache[e]=new Promise((n,t)=>{const a=document.createElement(\"script\");a.src=e,a.async=!0,a.onload=n,a.onerror=()=>t(new Error(\"Failed to load \"+e)),document.head.appendChild(a)}))}function $t(e){if(u(`link[href=\"${e}\"]`))return;const n=document.createElement(\"link\");n.rel=\"stylesheet\",n.href=e,document.head.appendChild(n)}async function je(e,n=\"Link copied\"){try{await navigator.clipboard.writeText(e)}catch{const a=document.createElement(\"textarea\");a.value=e,a.style.position=\"fixed\",a.style.opacity=\"0\",document.body.appendChild(a),a.select(),document.execCommand(\"copy\"),a.remove()}Q(n)}const qe='<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/><path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/>',Zt={folder:'<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>',file:qe,text:qe+'<path d=\"M16 13H8M16 17H8M10 9H8\"/>',sheet:qe+'<path d=\"M8 13h8M8 17h8M12 11v8\"/>',slides:qe+'<rect x=\"8\" y=\"12\" width=\"8\" height=\"6\" rx=\"1\"/>',pdf:qe+'<path d=\"M9 15h1.5a1.5 1.5 0 0 0 0-3H9v6M15 12v6M15 12h2\"/>',image:'<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21\"/>',video:'<path d=\"m22 8-6 4 6 4V8Z\"/><rect width=\"14\" height=\"12\" x=\"2\" y=\"6\" rx=\"2\"/>',audio:'<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>',archive:'<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4\"/>',code:'<path d=\"m16 18 6-6-6-6M8 6l-6 6 6 6\"/>',drive:'<path d=\"M22 12H2\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/><path d=\"M6 16h.01M10 16h.01\"/>',search:'<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.3-4.3\"/>',download:'<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5M12 15V3\"/>',link:'<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>',right:'<path d=\"m9 18 6-6-6-6\"/>',left:'<path d=\"m15 18-6-6 6-6\"/>',down:'<path d=\"m6 9 6 6 6-6\"/>',sun:'<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/>',moon:'<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>',auto:'<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\"/><path d=\"M8 21h8M12 17v4\"/>',grid:'<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1.5\"/>',list:'<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>',logout:'<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><path d=\"m16 17 5-5-5-5M21 12H9\"/>',x:'<path d=\"M18 6 6 18M6 6l12 12\"/>',select:'<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"3\"/><path d=\"m8.5 12 2.5 2.5 4.5-5\"/>',check:'<path d=\"M20 6 9 17l-5-5\"/>',copy:'<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>',external:'<path d=\"M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>',home:'<path d=\"m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/><path d=\"M9 22V12h6v10\"/>',alert:'<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 8v4M12 16h.01\"/>',lock:'<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>',sort:'<path d=\"m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16\"/>',mail:'<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/><path d=\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\"/>',more:'<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>',play:'<path d=\"M6 3l14 9-14 9V3z\"/>',back:'<path d=\"M19 12H5M12 19l-7-7 7-7\"/>',restart:'<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>',pause:'<path d=\"M6 4h4v16H6zM14 4h4v16h-4z\"/>',star:'<path d=\"M11.5 2.3a.55.55 0 0 1 1 0l2.6 5.4 5.9.9a.55.55 0 0 1 .3 1l-4.3 4.2 1 5.9a.55.55 0 0 1-.8.6L12 17.5l-5.2 2.8a.55.55 0 0 1-.8-.6l1-5.9L2.700 9.600a.55.55 0 0 1 .3-1l5.900-.9z\"/>',film:'<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M7 3v18M17 3v18M3 8h4M3 12h18M3 16h4M17 8h4M17 16h4\"/>',bookmark:'<path d=\"m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z\"/>',next:'<path d=\"M5 4l10 8-10 8V4zM19 5v14\"/>',prev:'<path d=\"M19 20 9 12l10-8v16zM5 19V5\"/>',volume:'<path d=\"M11 5 6 9H2v6h4l5 4V5zM15.500 8.500a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14\"/>',posters:'<rect width=\"7\" height=\"18\" x=\"3\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"18\" x=\"14\" y=\"3\" rx=\"1.5\"/>',bug:'<path d=\"M8 2l1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3 3 0 1 1 6 0v1\"/><path d=\"M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4\"/>'},h=(e,n=\"\")=>`<svg class=\"i ${n}\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">${Zt[e]||Zt.file}</svg>`,q=\"application/vnd.google-apps.folder\",en={video:[\"mp4\",\"webm\",\"mkv\",\"mov\",\"m4v\",\"avi\",\"wmv\",\"flv\",\"mpg\",\"mpeg\",\"ts\",\"3gp\",\"asf\",\"rm\",\"rmvb\",\"m3u8\"],audio:[\"mp3\",\"flac\",\"wav\",\"ogg\",\"oga\",\"opus\",\"m4a\",\"aac\",\"wma\",\"alac\"],image:[\"jpg\",\"jpeg\",\"png\",\"gif\",\"webp\",\"avif\",\"bmp\",\"svg\",\"ico\",\"tif\",\"tiff\",\"heic\"],archive:[\"zip\",\"rar\",\"7z\",\"tar\",\"gz\",\"bz2\",\"xz\",\"iso\"],code:[\"txt\",\"md\",\"markdown\",\"json\",\"js\",\"mjs\",\"ts\",\"tsx\",\"jsx\",\"css\",\"scss\",\"html\",\"htm\",\"xml\",\"yml\",\"yaml\",\"toml\",\"ini\",\"cfg\",\"conf\",\"log\",\"csv\",\"tsv\",\"srt\",\"vtt\",\"ass\",\"nfo\",\"sh\",\"bat\",\"ps1\",\"py\",\"rb\",\"php\",\"go\",\"rs\",\"java\",\"kt\",\"c\",\"h\",\"cpp\",\"hpp\",\"cs\",\"swift\",\"sql\",\"lua\",\"r\",\"dart\",\"env\",\"gitignore\"],sheet:[\"xls\",\"xlsx\",\"ods\"],slides:[\"ppt\",\"pptx\",\"odp\"],text:[\"doc\",\"docx\",\"odt\",\"rtf\",\"epub\"]},_e={\"application/vnd.google-apps.document\":{name:\"Google Doc\",icon:\"text\",formats:[\"pdf\",\"docx\",\"txt\"]},\"application/vnd.google-apps.spreadsheet\":{name:\"Google Sheet\",icon:\"sheet\",formats:[\"pdf\",\"xlsx\",\"csv\"]},\"application/vnd.google-apps.presentation\":{name:\"Google Slides\",icon:\"slides\",formats:[\"pdf\",\"pptx\"]},\"application/vnd.google-apps.drawing\":{name:\"Google Drawing\",icon:\"image\",formats:[\"png\",\"pdf\"]}};function me(e){return(e.fileExtension||(e.name.includes(\".\")?e.name.split(\".\").pop():\"\")).toLowerCase()}function J(e){if(e.mimeType===q)return\"folder\";if(_e[e.mimeType])return\"gdoc\";const n=me(e),t=e.mimeType||\"\";if(n===\"pdf\"||t===\"application/pdf\")return\"pdf\";for(const a of[\"video\",\"audio\",\"image\"])if(en[a].includes(n)||t.startsWith(a+\"/\"))return a;for(const a of[\"archive\",\"code\",\"sheet\",\"slides\",\"text\"])if(en[a].includes(n))return a;return t.startsWith(\"text/\")?\"code\":\"file\"}function kt(e){const n=J(e);return n===\"gdoc\"?h(_e[e.mimeType].icon,\"t-gdoc\"):h(n===\"file\"?\"file\":n,\"t-\"+n)}async function ke(e,n={},t=3){let a;for(let i=0;i<t;i++)try{const o=await fetch(e,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify(n)}),s=await o.json().catch(()=>null);if(o.status===401&&Z.login)return location.href=\"/login?error=\"+encodeURIComponent(s?.error?.message||\"Please sign in\"),new Promise(()=>{});if(!o.ok)throw new Error(s?.error?.message||s?.message||`Request failed (${o.status})`);if(!s)throw new Error(\"Empty response\");return s}catch(o){if(a=o,/not found|invalid/i.test(o.message))break;i<t-1&&await yt(700*(i+1))}throw a}const Ae=e=>\"gdi-pw:\"+e;function xt(e){for(let n=e.replace(/[^/]*$/,\"\");n;n=n.replace(/[^/]*\\/$/,\"\")){const t=sessionStorage.getItem(Ae(n));if(t!==null)return t}return\"\"}const it=new Map;function Q(e,n=\"ok\",t=2600){let a=u(\"#toasts\");a||(a=document.createElement(\"div\"),a.id=\"toasts\",document.body.appendChild(a));const i=document.createElement(\"div\");return i.className=\"toast \"+n,i.innerHTML=h(n===\"error\"?\"alert\":\"check\")+`<span>${c(e)}</span>`,a.appendChild(i),setTimeout(()=>{i.classList.add(\"out\"),setTimeout(()=>i.remove(),250)},t),i}const G={get theme(){return localStorage.getItem(\"gdi-theme\")||\"auto\"},set theme(e){localStorage.setItem(\"gdi-theme\",e)},get view(){return localStorage.getItem(\"gdi-view\")||(x.default_view===\"grid\"?\"grid\":\"list\")},set view(e){localStorage.setItem(\"gdi-view\",e)},get media(){return localStorage.getItem(\"gdi-media-view\")||\"poster\"},set media(e){localStorage.setItem(\"gdi-media-view\",e)},get sort(){try{return JSON.parse(localStorage.getItem(\"gdi-sort\"))||{by:\"name\",dir:1}}catch{return{by:\"name\",dir:1}}},set sort(e){localStorage.setItem(\"gdi-sort\",JSON.stringify(e))}};function Lt(){let e=G.theme;if([\"auto\",\"light\",\"dark\"].includes(e)||(e=\"auto\"),e===\"auto\"){const t=String(x.theme||\"auto\").toLowerCase();t===\"auto\"?e=matchMedia(\"(prefers-color-scheme: dark)\").matches?\"dark\":\"light\":e=[\"dark\",\"darkly\",\"cyborg\",\"slate\",\"solar\",\"superhero\",\"vapor\",\"quartz\"].includes(t)?\"dark\":\"light\"}document.documentElement.dataset.theme=e;const n=u(\"#theme-btn\");n&&(n.innerHTML=h(G.theme===\"auto\"?\"auto\":G.theme===\"dark\"?\"moon\":\"sun\"),n.title=\"Theme: \"+G.theme)}matchMedia(\"(prefers-color-scheme: dark)\").addEventListener?.(\"change\",Lt);function st(){const e=location.pathname,n=new URLSearchParams(location.search);if(e===\"/fallback\")return{page:n.has(\"a\")?\"file\":\"list\",fallback:!0,id:n.get(\"id\")||\"\",drive:0,play:n.has(\"play\"),t:+n.get(\"t\")||0};let t=e.match(/^\\/(\\d+):search$/);return t?{page:\"search\",drive:+t[1],q:n.get(\"q\")||\"\"}:(t=e.match(/^\\/(\\d+):(\\/.*)$/),t?{page:t[2].endsWith(\"/\")?\"list\":\"file\",drive:+t[1],path:t[2],play:n.has(\"play\"),t:+n.get(\"t\")||0}:{page:\"home\",drive:0})}let A=0,z=st();function ee(e,n=!1){if(e===location.pathname+location.search&&!n)return;const t=!n&&z.page===\"file\"&&!z.play&&/[?&]play=/.test(e);history[n?\"replaceState\":\"pushState\"]({y:0,film:t},\"\",e),Ke(),window.scrollTo(0,0)}document.addEventListener(\"click\",e=>{const n=e.target.closest(\"a[href]\");if(!n||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||n.target||n.hasAttribute(\"download\")||n.dataset.native!==void 0)return;const t=new URL(n.href,location.href);t.origin===location.origin&&/^\\/(\\d+:|fallback$|$)/.test(t.pathname)&&(e.preventDefault(),ee(t.pathname+t.search))});let ot=\"\";window.addEventListener(\"popstate\",()=>{ot&&(history.replaceState(history.state,\"\",ot),document.title=\"\"),ot=\"\",Ke()});function Rn(){return x.logo_image&&x.logo_link_name?`<img src=\"${c(x.logo_link_name)}\" alt=\"${c(Z.siteName)}\" style=\"${x.logo_height?`height:${c(x.logo_height)};`:\"height:28px;\"}${x.logo_width?`width:${c(x.logo_width)};`:\"\"}\">`:`<span class=\"brand-mark\"></span><span class=\"brand-name\">${c(x.logo_link_name||Z.siteName)}</span>`}function Nn(){document.body.classList.toggle(\"fixed-header\",x.fixed_header!==!1),document.body.classList.toggle(\"fixed-footer\",!!x.fixed_footer),wa.innerHTML=`\n<header class=\"topbar\">\n  <div class=\"topbar-inner\">\n    <a class=\"brand\" href=\"/\">${Rn()}</a>\n    ${oe.length>1?`<div class=\"menu\" id=\"drive-menu\">\n      <button class=\"btn btn-ghost drive-btn\" data-menu>${h(\"drive\")}<span class=\"drive-name\"></span>${h(\"down\",\"sm\")}</button>\n      <div class=\"menu-pop\">${oe.map((n,t)=>`<a class=\"menu-item\" data-drive=\"${t}\" href=\"/${t}:/\">${h(\"drive\")}<span>${c(n)}</span></a>`).join(\"\")}</div>\n    </div>`:\"\"}\n    <form class=\"search\" id=\"search-form\" role=\"search\">\n      ${h(\"search\")}\n      <input id=\"search-input\" type=\"search\" name=\"q\" placeholder=\"Search files\" autocomplete=\"off\" aria-label=\"Search\">\n      <kbd>/</kbd>\n    </form>\n    <div class=\"top-actions\">\n      ${x.contact_link?`<a class=\"btn btn-ghost btn-icon\" href=\"${c(x.contact_link)}\" target=\"_blank\" rel=\"noopener\" title=\"Contact\">${h(\"mail\")}</a>`:\"\"}\n      <button class=\"btn btn-ghost btn-icon\" id=\"theme-btn\" type=\"button\"></button>\n      ${Z.login&&x.show_logout_button!==!1?`<a class=\"btn btn-ghost btn-icon\" href=\"/logout\" data-native title=\"Sign out\">${h(\"logout\")}</a>`:\"\"}\n    </div>\n  </div>\n  <div class=\"progress\" id=\"progress\"></div>\n</header>\n<main id=\"content\" class=\"container\"></main>\n${x.show_quota?'<div class=\"container\"><div class=\"quota\" id=\"quota\" hidden><div class=\"quota-text\"></div><div class=\"quota-bar\"><span></span></div></div></div>':\"\"}\n<footer class=\"footer\"${x.hide_footer?\" hidden\":\"\"}>\n  <div class=\"container footer-inner\">\n    <span>\\xA9 ${c(x.copyright_year||new Date().getFullYear())} ${x.company_link?`<a href=\"${c(x.company_link)}\" target=\"_blank\" rel=\"noopener\">${c(x.company_name||Z.siteName)}</a>`:c(x.company_name||Z.siteName)}</span>\n    ${x.credit?`<span class=\"muted\">Powered by <a href=\"https://gitlab.com/GoogleDriveIndex/Google-Drive-Index\" target=\"_blank\" rel=\"noopener\">Google Drive Index</a> v${c(Z.version)} (${c(Z.build)})</span>`:\"\"}\n  </div>\n</footer>\n<div class=\"selbar\" id=\"selbar\" hidden>\n  <span id=\"sel-count\"></span>\n  <button class=\"btn btn-sm btn-ghost\" id=\"sel-all\">Select all</button>\n  ${x.disable_player?\"\":`<button class=\"btn btn-sm\" data-bulk=\"play\" title=\"Play\">${h(\"play\")}<span>Play</span></button>`}\n  ${xn(\"up\")}\n  <button class=\"btn btn-sm\" data-bulk=\"download\" title=\"Download\">${h(\"download\")}<span>Download</span></button>\n  <button class=\"btn btn-sm\" data-bulk=\"copy\" title=\"Copy links\">${h(\"link\")}<span>Copy links</span></button>\n  <button class=\"btn btn-sm btn-ghost btn-icon\" id=\"sel-clear\" title=\"Clear selection\" aria-label=\"Clear selection\">${h(\"x\")}</button>\n</div>`,u(\"#theme-btn\").addEventListener(\"click\",()=>{G.theme={auto:\"light\",light:\"dark\",dark:\"auto\"}[G.theme]||\"auto\",Lt(),Q(\"Theme: \"+G.theme)}),Lt(),u(\"#search-form\").addEventListener(\"submit\",n=>{n.preventDefault();const t=u(\"#search-input\").value.trim();t&&ee(`/${z.drive||0}:search?q=${encodeURIComponent(t)}`)}),document.addEventListener(\"click\",n=>{const t=n.target.closest(\"[data-menu]\");re(\".menu.open\").forEach(a=>{(!t||a!==t.parentElement)&&a.classList.remove(\"open\")}),t&&(n.preventDefault(),t.setAttribute(\"aria-expanded\",t.parentElement.classList.toggle(\"open\")))}),document.addEventListener(\"keydown\",n=>{const t=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);n.key===\"/\"&&!t&&(n.preventDefault(),u(\"#search-input\").focus()),n.key===\"Escape\"&&!n.defaultPrevented&&(re(\".menu.open\").forEach(a=>a.classList.remove(\"open\")),t&&document.activeElement.blur(),ct())}),u(\"#sel-all\").addEventListener(\"click\",()=>rt?.()),u(\"#selbar\").addEventListener(\"click\",n=>{const t=n.target.closest(\"[data-bulk]\");t&&Tn(t.dataset.bulk,[...fe.values()])}),u(\"#sel-clear\").addEventListener(\"click\",ct);const e=()=>document.body.classList.toggle(\"scrolled\",scrollY>24);addEventListener(\"scroll\",e,{passive:!0}),x.show_quota&&Un(),x.debug_mode&&nt.mount()}function Fn(){const e=u(\".drive-name\");e&&(e.textContent=oe[z.drive]||oe[0]||\"\"),re(\"#drive-menu .menu-item\").forEach(t=>t.classList.toggle(\"active\",+t.dataset.drive===z.drive&&z.page!==\"home\"));const n=u(\"#search-input\");n&&(n.value=z.page===\"search\"?z.q:\"\"),u(\"#drive-menu\")?.toggleAttribute(\"hidden\",z.page===\"home\")}function ve(e){const n=u(\"#progress\");n&&n.classList.toggle(\"on\",e)}async function Un(){try{const t=(await(await fetch(`/${z.drive||0}:quota`)).json()).storageQuota;if(!t)return;const a=+t.usage||0,i=+t.limit||0,o=i?Math.min(100,a/i*100):0,s=u(\"#quota\");u(\".quota-text\",s).textContent=i?`${ne(a)} of ${ne(i)} used (${o.toFixed(1)}%)`:`${ne(a)} used`,u(\".quota-bar span\",s).style.width=o+\"%\",s.classList.toggle(\"warn\",o>90),s.hidden=!1}catch{}}const fe=new Map;let rt=null,Mt=null;const lt=()=>document.body.classList.contains(\"selecting\");function Ce(){const e=u(\"#selbar\");e&&(e.hidden=fe.size===0&&!lt(),u(\"#sel-count\").textContent=fe.size+\" selected\",re(\"[data-bulk], [data-menu]\",e).forEach(n=>{n.disabled=!fe.size}),Mt?.())}function ct(){fe.clear(),document.body.classList.remove(\"selecting\"),Ce()}function dt(e){return`<nav class=\"crumbs\" aria-label=\"Breadcrumb\">${e.map((n,t)=>{const a=t===e.length-1,i=`${n.icon?h(n.icon,\"sm\"):\"\"}<span>${c(n.label)}</span>`;return(t?h(\"right\",\"sep\"):\"\")+(a||!n.href?`<span class=\"crumb current\" title=\"${c(n.label)}\">${i}</span>`:`<a class=\"crumb\" href=\"${c(n.href)}\" title=\"${c(n.label)}\">${i}</a>`)}).join(\"\")}</nav>`}function Tt(e,n,t){const a=[{label:oe[e]||\"Drive\",href:`/${e}:/`,icon:\"drive\"}],i=n.split(\"/\").filter(Boolean);let o=`/${e}:/`;return i.forEach((s,l)=>{const p=l===i.length-1;o+=s+(p&&t?\"\":\"/\"),a.push({label:ze(s),href:o})}),oe.length>1&&a.unshift({label:\"Home\",href:\"/\",icon:\"home\"}),dt(a)}const xe=(e,n,t=\"\",a=\"\")=>`<div class=\"empty\">${h(e)}<h3>${c(n)}</h3>${t?`<p>${c(t)}</p>`:\"\"}${a}</div>`,Oe=e=>xe(\"alert\",\"Something went wrong\",String(e?.message||e),'<button class=\"btn\" onclick=\"location.reload()\">Try again</button>'),Et=e=>`<div class=\"skeleton\">${'<div class=\"sk-row\"><span></span><span></span><span></span></div>'.repeat(e)}</div>`;function he(e){document.title=e?`${e} \\xB7 ${Z.siteName}`:Z.siteName}const Bn=/\\b(2160p|1440p|1080p|720p|480p|360p|4K|UHD|HDR10\\+?|HDR|Dolby[ .]?Vision|DV|10bit|x26[45]|H\\.?26[45]|HEVC|AVC|AV1|Blu-?Ray|BDRip|BRRip|REMUX|WEB[-. ]?DL|WEB[-. ]?Rip|HDTV|HDRip|DVDRip|DDP?\\+?[. ]?[257]\\.[01]|DTS(?:-HD)?|TrueHD|Atmos|AAC(?:[. ]?[257]\\.[01])?|FLAC)(?![a-z0-9])/gi,Vn=/(?:^|[^a-z0-9])(?:S(\\d{1,2})[. _-]?E(\\d{1,3})(?!\\d)|(\\d{1,2})x(\\d{2,3})(?![\\dp]))/i,Kn=/(?:^|[^a-z0-9])(?:season[ ._-]*|S)(\\d{1,2})(?![a-z0-9])/i,St=/^(?:season|series|s)[ ._-]*(\\d{1,2})\\b/i,tn=/[[({]?\\s*(?:imdb(?:id)?[-=: ]*)?\\b(tt\\d{7,9})\\b\\s*[\\])}]?/i,nn=/\\b(movies?|films?|cinema)\\b/i,an=/\\b(tv|series|web ?series|shows?|anime|serials?)\\b/i,qn=/^(action|adventure|animation|anime|comedy|crime|documentar(y|ies)|drama|family|fantasy|horror|kids|musicals?|mystery|romance|sci-?fi|thriller|war|western|classics?|new|old|others?|misc|extras?|subs?|subtitles|samples?|trailers?|downloads?|uploads?|tamil|telugu|hindi|malayalam|kannada|english|korean|japanese|dubbed|hollywood|bollywood|kollywood|tollywood|\\d+p|4k)$/i,Wn=/(\\S)\\s+(tamil|telugu|hindi|malayalam|kannada|bengali|marathi|punjabi|korean|japanese|dual audio|multi audio|multi|dubbed)$/i,ce=e=>e.normalize(\"NFKD\").replace(/[\\u0300-\\u036f'’.]/g,\"\").toLowerCase().replace(/[^\\p{L}\\p{M}\\p{N}]+/gu,\" \").trim();function jt(e,n){let t=n?e:e.replace(/\\.[a-z0-9]{2,5}$/i,\"\");const a=(t.match(tn)||[])[1]||\"\";a&&(t=t.replace(tn,\" \").trim());for(let w=0;w<2;w++)t=t.replace(/^\\s*(?:\\[[^\\]]*\\]|@\\S+|www\\.\\S+)\\s*[-–_]*\\s*/i,\"\")||t;const i=w=>(/\\s/.test(w.trim())?w.replace(/_/g,\" \"):w.replace(/[._]+/g,\" \")).replace(/\\s+/g,\" \").replace(/^[\\s.–-]+|[\\s.([{–-]+$/g,\"\"),o=[...t.matchAll(Bn)],s=[...new Map(o.map(w=>[w[0].toLowerCase(),w[0].replace(/^(DDP?\\+?|AAC)[. ]/i,\"$1 \")])).values()].slice(0,5);let l=o.length?o[0].index:t.length;const p=n?null:t.match(Vn),d=p?null:t.match(Kn),b=[...t.slice(0,l).matchAll(/(?<![\\dp])(?:19|20)\\d{2}(?![\\dp]|[-._ ]\\d\\d[-._ ]\\d\\d)/g)].filter(w=>w.index>0),f=b.length?b[b.length-1]:null;let g=\"\";if(p){const w=p.index+p[0].length;g=l>w?i(t.slice(w,l)):\"\",l=Math.min(l,p.index)}d&&d.index>0&&(l=Math.min(l,d.index)),f&&(l=Math.min(l,f.index));const v=i(t.slice(0,l)).replace(Wn,\"$1\"),$=(t.slice(l).match(/\\b(?:cd|disc|disk|part|pt)[ ._-]?(\\d)\\b/i)||[])[1]||\"\";return{title:v||i(t)||e,named:!!v,year:f?f[0]:\"\",imdb:a,tags:s,sub:g,disc:$,season:p?+(p[1]||p[3]):d?+d[1]:0,ep:p?+(p[2]||p[4]):0,type:p||d?\"series\":\"movie\"}}const _t=new Map;function ye(e,n=[]){const t=n.join(\"/\")+\"/\"+e.name;if(_t.has(t))return _t.get(t);const a=e.mimeType===q,i=jt(e.name,a),o=n.slice(-2).join(\" / \"),s=((n[n.length-1]||\"\").match(St)||[])[1],l=n.slice().reverse().find(d=>!St.test(d))||\"\",p=l?jt(l,!0):null;if(!a&&!i.ep&&s){const d=e.name.match(/^\\D{0,12}?(\\d{1,3})(?=\\D)\\s*[-._ ]*(.*?)(\\.[a-z0-9]{2,5})$/i);d&&Object.assign(i,{ep:+d[1],season:+s,type:\"series\",named:!1,sub:jt(d[2]+d[3]).title.replace(/^\\d+$/,\"\")})}if(p&&p.named&&!a){const d=ce(p.title).includes(ce(i.title))||ce(i.title).includes(ce(p.title));i.ep&&!i.named?Object.assign(i,{title:p.title,named:!0,year:p.year,imdb:i.imdb||p.imdb}):d&&(p.year||p.imdb)&&Object.assign(i,{title:i.ep?i.title:p.title,year:i.year||p.year,imdb:i.imdb||p.imdb})}return a&&i.type===\"movie\"&&!nn.test(o)&&an.test(o)&&(i.type=\"series\"),a&&St.test(e.name)?Object.assign(i,{film:!1,seasonFolder:!0}):a?i.film=!!(i.imdb||i.year||i.season||an.test(o)&&!qn.test(i.title)):i.film=!!(i.imdb||i.ep||i.year||i.tags.length||nn.test(o)||(e.videoMediaMetadata?.durationMillis||0)>36e5),i.label=i.ep?`S${i.season} E${i.ep}`:\"\",i.same=i.film&&!a&&(i.year||i.ep||i.tags.length)?[i.type,ce(i.title),i.ep?\"\":i.year,i.season,i.ep,i.disc].join(\"|\"):\"\",_t.set(t,i),i}const De=e=>e.replace(/^\\/\\d+:/,\"\").split(\"/\").slice(1,-1).map(ze);function ie(e){const n=(e.name.match(/\\b(2160|1440|1080|720|480|360)p\\b/i)||[])[1]||(/\\b(4K|UHD)\\b/i.test(e.name)?2160:0),{width:t=0,height:a=0}=e.videoMediaMetadata||{},i=+n||(t?([[3200,2160],[2200,1440],[1700,1080],[1100,720],[800,480]].find(([o])=>Math.max(t,a)>=o)||[0,Math.min(t,a)])[1]:0);return{height:i,label:i>=2160?\"4K\":i?i+\"p\":\"\"}}const pt=e=>Math.round((e.videoMediaMetadata?.durationMillis||0)/6e4),He=e=>e>=60?`${Math.floor(e/60)}h${e%60?` ${e%60}m`:\"\"}`:e?e+\" min\":\"\";function Re(e,n){const t=new Map;e.forEach((a,i)=>{const o=ye(a,n(a)),s=o.same||\"n\"+i;t.has(s)?t.get(s).files.push(a):t.set(s,{info:o,files:[a]})});for(const a of t.values())a.files.sort((i,o)=>ie(o).height-ie(i).height||(+o.size||0)-(+i.size||0));return[...t.values()]}function Ct(e){const n=e.map(t=>{const a=(t.name.match(/\\b(extended|director'?s[ .]cut|unrated|theatrical|remastered|imax|3d|remux|hdr)\\b/i)||[])[0];return[ie(t).label||me(t).toUpperCase(),a&&a.replace(\".\",\" \")].filter(Boolean).join(\" \")});return n.map((t,a)=>n.indexOf(t)!==n.lastIndexOf(t)?`${t} \\xB7 ${ne(e[a].size)}`:t)}const We=new Map,Dt=\"gdi-match\",Ht=e=>[e.type,ce(e.title),e.year].join(\"|\");function Pt(e,n){if(x.movie_info===!1||!e.film)return\"\";const t=W.read(Dt)[Ht(e)];if(t===\"none\")return\"\";const a=new URLSearchParams(t?{id:t.id,type:t.type}:e.imdb?{id:e.imdb,type:e.type}:{type:e.type,title:e.title,year:e.year});return e.type===\"series\"&&n&&a.set(\"season\",n),a.toString()}let It=0;const sn=[];function Ne(e,n=0){const t=Pt(e,n);if(!t)return Promise.resolve(null);if(We.has(t))return We.get(t).promise;const a={};return We.set(t,a),a.promise=(async()=>{It>=6&&await new Promise(i=>sn.push(i)),It++;try{const i=await fetch(`/${z.drive||0}:movie?${t}`);if(!i.ok)throw new Error(i.status);const o=await i.json();return a.value=o.id?o:null}catch{return We.delete(t),null}finally{It--,sn.shift()?.()}})(),a.promise}const Le=(e,n=0)=>We.get(Pt(e,n))?.value,on=e=>(e||\"\").replace(\"/background/medium/\",\"/background/small/\"),rn=e=>(e||\"\").replace(\"/poster/small/\",\"/poster/medium/\"),Gn=e=>e?.rating?`<span class=\"rating\">${h(\"star\")}${e.rating.toFixed(1)}</span>`:\"\",ge=(e,n=\"\")=>e?`<img loading=\"lazy\" decoding=\"async\" referrerpolicy=\"no-referrer\" src=\"${c(e)}\" alt=\"\"${n} onerror=\"this.remove()\">`:\"\";let ut=[];function Fe(e){const n=e.info?.film?ut.push(e)-1:-1,t=e.key?de(e.key):null,a=t&&t.d?Math.min(100,t.t/t.d*100):0,i=!a&&e.key&&W.read(Pe)[e.key];return`<a class=\"tile ${e.wide?\"wide\":\"poster\"}\" href=\"${c(e.href)}\" title=\"${c(e.tip||e.title)}\"${n>=0?` data-film=\"${n}\"`:\"\"}${e.key?` data-key=\"${c(e.key)}\"`:\"\"}>\n  <span class=\"tile-media\">${h(e.icon||\"film\")}${ge(e.img)}${e.tag?`<b class=\"tile-tag\">${c(e.tag)}</b>`:\"\"}${i?`<span class=\"tile-seen\" title=\"Watched\">${h(\"check\")}</span>`:\"\"}${e.icon===\"folder\"?\"\":`<span class=\"tile-play\">${h(\"play\")}</span>`}${a?`<span class=\"bar\"><i style=\"width:${a.toFixed(1)}%\"></i></span>`:\"\"}</span>\n  <span class=\"tile-body\"><span class=\"tile-name\">${c(e.title)}</span><span class=\"tile-meta\">${c(e.meta||\"\")}</span></span>${e.remove?`<button class=\"tile-x\" type=\"button\" data-remove=\"${c(e.remove)}\" title=\"Remove from this row\" aria-label=\"Remove from this row\">${h(\"x\")}</button>`:\"\"}</a>`}function ln(e,n,t){if(!t)return;const a=n.wide&&(t.episodes||[]).find(o=>o.n===n.info.ep)?.image,i=n.wide?a||on(t.backdrop):t.poster;if(i){const o=new Image;o.alt=\"\",o.decoding=\"async\",o.referrerPolicy=\"no-referrer\",o.onload=()=>{const s=u(\".tile-media\",e);u(\"img\",s)?.remove(),u(\".i\",s).after(o)},o.src=i}n.keepTitle||(u(\".tile-name\",e).textContent=t.title),n.meta||(u(\".tile-meta\",e).innerHTML=[c(t.year),Gn(t)].filter(Boolean).join(\"\"))}const zt=new IntersectionObserver(e=>e.forEach(n=>{if(!n.isIntersecting)return;zt.unobserve(n.target);const t=ut[n.target.dataset.film];t&&Ne(t.info,t.season).then(a=>{n.target.isConnected&&ln(n.target,t,a)})}),{rootMargin:\"400px\"}),cn=new ResizeObserver(e=>e.forEach(n=>n.target.closest(\".row-section\")?.classList.toggle(\"fits\",n.target.scrollWidth<=n.target.clientWidth+1)));function Ge(e){re(\".film-row\",e).forEach(n=>cn.observe(n)),re(\"[data-film]\",e).forEach(n=>{const t=ut[n.dataset.film],a=Le(t.info,t.season);a!==void 0?ln(n,t,a):zt.observe(n)})}const mt=(e,n,t=\"\")=>n.length?`<section class=\"row-section\"${t?` id=\"${t}\"`:\"\"}><div class=\"row-head\"><h2>${c(e)}</h2><span class=\"row-nav\"><button class=\"btn btn-ghost btn-icon btn-sm\" data-scroll=\"-1\" aria-label=\"Scroll left\">${h(\"left\")}</button><button class=\"btn btn-ghost btn-icon btn-sm\" data-scroll=\"1\" aria-label=\"Scroll right\">${h(\"right\")}</button></span></div><div class=\"film-row\">${n.join(\"\")}</div></section>`:\"\";document.addEventListener(\"click\",e=>{const n=e.target.closest(\"[data-remove]\");if(n){e.preventDefault();const[a,i]=n.dataset.remove.split(`\n`);W.set(a,i);const o=n.closest(\".row-section\");n.closest(\".tile\").remove(),u(\".tile\",o)||o.remove();return}const t=e.target.closest(\"[data-scroll]\");if(t){const a=u(\".film-row\",t.closest(\".row-section\"));a.scrollBy({left:t.dataset.scroll*a.clientWidth*.85,behavior:\"smooth\"})}},!0);function dn(e){return`<section class=\"hero-film${e.backdrop?\" has-art\":\"\"}\">\n  ${e.backdrop?`<div class=\"hero-art\">${ge(e.backdrop)}</div>`:\"\"}\n  ${e.crumbs||\"\"}\n  <div class=\"hero-main${e.wide?\" wide\":\"\"}\">\n    ${e.art}\n    <div class=\"hero-text\">\n      <h1>${c(e.title)}</h1>\n      ${e.sub?`<p class=\"hero-sub\">${c(e.sub)}</p>`:\"\"}\n      <p class=\"hero-facts\">${e.facts.filter(Boolean).join(\"\")}</p>\n      ${e.genres?.length?`<p class=\"hero-genres\">${e.genres.map(c).join(\" \\xB7 \")}</p>`:\"\"}\n      ${e.plot?`<p class=\"hero-plot\">${c(e.plot)}</p>`:\"\"}\n      ${e.actions||\"\"}\n    </div>\n  </div>\n</section>`}const pn=e=>e?`<a class=\"imdb\" href=\"https://www.imdb.com/title/${c(e.id)}/\" target=\"_blank\" rel=\"noopener noreferrer\" title=\"Open on IMDb\">${e.rating?h(\"star\")+e.rating.toFixed(1):\"\"}<b>IMDb</b></a>`:\"\",Xe=e=>e?`<span>${c(e)}</span>`:\"\";function At(e,n=\"\"){const t=document.createElement(\"dialog\");return t.className=\"modal \"+n,t.innerHTML=`<button class=\"btn btn-ghost btn-icon modal-x\" type=\"button\" aria-label=\"Close\">${h(\"x\")}</button>${e}`,t.addEventListener(\"click\",a=>{(a.target===t||a.target.closest(\".modal-x\"))&&t.close()}),t.addEventListener(\"close\",()=>t.remove()),document.body.appendChild(t),t.showModal(),t}const W={read(e){try{return JSON.parse(localStorage.getItem(e))||{}}catch{return{}}},set(e,n,t,a=300){const i=W.read(e);delete i[n],t&&(i[n]=t),Object.keys(i).slice(0,-a).forEach(o=>delete i[o]);try{localStorage.setItem(e,JSON.stringify(i))}catch{}}},ue=\"gdi-pos\",Pe=\"gdi-seen\",Ye=\"gdi-list\";function de(e){const n=W.read(ue)[e];return typeof n==\"number\"?{t:n,d:0,w:0}:n||null}function Xn(e,n,t,a){t&&n>t-Math.max(10,t*.04)?(W.set(ue,e),W.set(Pe,e,Date.now(),1e3)):(n>5||de(e)?.t!==0)&&W.set(ue,e,n>5&&t?{...de(e),...a,t:Math.floor(n),d:Math.floor(t),w:Date.now()}:null,100)}const un=e=>e+(e.includes(\"?\")?\"&\":\"?\")+\"a=view\",Y=e=>e.replace(/[?&]a=view.*$/,\"\");function Yn(e){const n=e.split(\"?\")[0];return ye({name:ze(n.split(\"/\").pop())},De(n))}function mn(e){if(x.home_rows===!1)return\"\";const n=a=>Object.entries(W.read(a)).filter(([i,o])=>typeof o==\"object\"&&(e===null||i.startsWith(`/${e}:`))).sort((i,o)=>o[1].w-i[1].w).slice(0,20),t=(a,i)=>([o,s])=>{const l=o.startsWith(\"/fallback\")?null:Yn(o),p=s.d?Math.max(1,Math.round((s.d-s.t)/60)):0;return Fe({href:un(o)+(i?\"&play=1\":\"\"),key:o,info:l,season:i?l?.season:0,wide:i,img:s.i,title:s.n||l?.title||\"Video\",meta:i?[s.s||l?.label,p?He(p)+\" left\":\"Up next\"].filter(Boolean).join(\" \\xB7 \"):s.s,remove:a+`\n`+o})};return mt(\"Continue watching\",x.disable_player?[]:n(ue).map(t(ue,!0)))+mt(\"My list\",n(Ye).map(t(Ye,!1)))}const be=()=>u(\"#content\");function fn(){if(oe.length===1)return ee(\"/0:/\",!0);he(\"\"),be().innerHTML=`\n<section class=\"hero\">\n  <h1>${c(Z.siteName)}</h1>\n  <p class=\"muted\">${Se(oe.length,\"drive\")} available</p>\n</section>\n<div class=\"drive-grid\">${oe.map((e,n)=>`\n  <a class=\"drive-card\" href=\"/${n}:/\">\n    <span class=\"drive-card-icon\">${h(\"drive\")}</span>\n    <span class=\"drive-card-name\">${c(e)}</span>\n    ${h(\"right\",\"chev\")}\n  </a>`).join(\"\")}\n</div>${mn(null)}`,Ge(be())}function Ot(e){const n=G.sort;return`\n${e}\n<div id=\"hero\"></div>\n<div id=\"rows\"></div>\n<div id=\"head-md\" class=\"markdown card\" hidden></div>\n<div class=\"folder-acts\" id=\"folder-acts\" hidden></div>\n<div class=\"toolbar\">\n  <div class=\"filter\">${h(\"search\",\"sm\")}<input id=\"filter\" type=\"search\" placeholder=\"Filter this folder\" autocomplete=\"off\"></div>\n  <div class=\"toolbar-right\">\n    <span class=\"muted count\" id=\"count\"></span>\n    <label class=\"select\" title=\"Sort\">${h(\"sort\",\"sm\")}\n      <select id=\"sort\">\n        ${[[\"name\",1,\"Name A\\u2013Z\"],[\"name\",-1,\"Name Z\\u2013A\"],[\"date\",-1,\"Newest\"],[\"date\",1,\"Oldest\"],[\"size\",-1,\"Largest\"],[\"size\",1,\"Smallest\"]].map(([t,a,i])=>`<option value=\"${t}:${a}\"${n.by===t&&n.dir===a?\" selected\":\"\"}>${i}</option>`).join(\"\")}\n      </select>\n    </label>\n    <div class=\"segmented\" role=\"group\" aria-label=\"View\">\n      <button class=\"btn btn-ghost btn-icon\" data-view=\"poster\" title=\"Posters\" hidden>${h(\"posters\")}</button>\n      <button class=\"btn btn-ghost btn-icon\" data-view=\"grid\" title=\"Grid view\">${h(\"grid\")}</button>\n      <button class=\"btn btn-ghost btn-icon\" data-view=\"list\" title=\"List view\">${h(\"list\")}</button>\n    </div>\n  </div>\n</div>\n<div class=\"listing ${G.view}\" id=\"listing\">\n  <div class=\"list-head\">\n    ${x.allow_selecting_files?'<input type=\"checkbox\" id=\"select-all\" class=\"check\" aria-label=\"Select all\">':\"<span></span>\"}\n    ${[[\"name\",\"Name\",!0,\"\"],[\"size\",\"Size\",x.display_size,\"col-size\"],[\"date\",\"Modified\",x.display_time,\"col-date\"]].map(([t,a,i,o])=>i?`<button type=\"button\" class=\"${o}\" data-sort=\"${t}\">${a}${h(\"down\",\"sm\")}</button>`:`<span class=\"${o}\"></span>`).join(\"\")}<span></span>\n  </div>\n  <div id=\"items\">${Et(8)}</div>\n  <div id=\"sentinel\"></div>\n</div>\n<div id=\"readme-md\" class=\"markdown card\" hidden></div>`}function Rt(e){const n=A,t=e.cached||{items:[],next:null,index:0,done:!1};let a=!1,i=\"\",o=null,s=G.view;const l=e.segs||(()=>[]),p=u(\"#items\"),d=u(\"#listing\"),b=r=>r.link||e.hrefFor(r),f=r=>x.allow_selecting_files&&!!(r.mimeType===q?e.hrefFor(r):r.link),g=r=>({...r,href:e.hrefFor(r)}),v=(r,L)=>{L?fe.set(b(r),g(r)):fe.delete(b(r))},$=()=>re(\".item, a.tile, a.ep\",p).filter(r=>!r.parentElement.closest(\".item\")),w=r=>r.classList.contains(\"item\")?C[+r.dataset.idx]:C.find(L=>e.hrefFor(L)===r.getAttribute(\"href\"));rt=async()=>{await E(),$().forEach(r=>{const L=w(r);L&&f(L)&&v(L,!0)}),Ce()},Mt=()=>{const r=lt();let L=!1,D=!0;$().forEach(B=>{const V=w(B);if(!V||!f(V))return;const N=fe.has(b(V));N?L=!0:D=!1,B.classList.toggle(\"selected\",N);const T=u(\".row-check\",B);T?T.checked=N:r?(B.setAttribute(\"role\",\"checkbox\"),B.setAttribute(\"aria-checked\",N)):(B.removeAttribute(\"role\"),B.removeAttribute(\"aria-checked\"))});const U=u(\"#select-all\");U&&(U.checked=L&&D,U.indeterminate=L&&!D);const _=u(\"#folder-acts [data-select]\");_&&(_.classList.toggle(\"on\",r),_.setAttribute(\"aria-pressed\",r))},pe(()=>{rt=Mt=null});function m(){const r=u(\"#folder-acts\"),L=C.filter(B=>B.mimeType!==q),D=!e.mixed&&C.length>0&&(L.length>0||z.fallback||z.path!==\"/\"),U=D&&(L.some(Bt)||L.length<C.length),_=`${U&&!x.disable_player?`<button class=\"btn\" type=\"button\" data-bulk=\"play\">${h(\"play\")}Play all</button>`:\"\"}${U?xn():\"\"}${D&&x.display_download?`<button class=\"btn\" type=\"button\" data-bulk=\"download\">${h(\"download\")}Download all</button>`:\"\"}${x.allow_selecting_files&&C.some(f)?`<button class=\"btn toggle\" type=\"button\" data-select aria-pressed=\"false\">${h(\"select\")}Select</button>`:\"\"}`;r.hidden=!_,r.dataset.html!==_&&(r.innerHTML=_,r.dataset.html=_)}u(\"#folder-acts\").addEventListener(\"click\",async r=>{if(r.target.closest(\"[data-select]\"))return lt()?ct():(document.body.classList.add(\"selecting\"),Ce());const L=r.target.closest(\"[data-bulk]\");L&&(await E(),n===A&&Tn(L.dataset.bulk,C.map(g)))});async function E(){for(;!t.done&&n===A;)a?await yt(100):await y()}function S(){const{by:r,dir:L}=G.sort,D=t.items.filter(V=>!i||V.name.toLowerCase().includes(i)),U=D.filter(V=>V.mimeType===q),_=D.filter(V=>V.mimeType!==q),B=(V,N)=>r===\"size\"?L*((+V.size||0)-(+N.size||0)):r===\"date\"?L*(new Date(V.modifiedTime||0)-new Date(N.modifiedTime||0)):L*V.name.localeCompare(N.name,void 0,{numeric:!0,sensitivity:\"base\"});return U.sort(r===\"size\"?(V,N)=>V.name.localeCompare(N.name,void 0,{numeric:!0}):B),_.sort(B),U.concat(_)}function P(){const r=t.items.filter(_=>_.mimeType===q||!/\\.(srt|vtt|ass|ssa|sub|idx|nfo|txt|md|jpe?g|png|webp)$/i.test(_.name));if(!r.length)return null;const L=r.map(_=>ye(_,l(_))),D=l(r[0]);if(L.filter(_=>_.seasonFolder).length>=r.length*.6)return D.length?{kind:\"show\",info:{...ye({name:D[D.length-1],mimeType:q},D.slice(0,-1)),film:!0,type:\"series\"},season:0}:null;if(L.filter(_=>_.film).length<r.length*.6)return null;const U=L.filter(_=>_.ep);return!e.mixed&&U.length>r.length*.7&&new Set(U.map(_=>ce(_.title)+_.season)).size===1?{kind:\"season\",info:U[0],season:U[0].season}:{kind:\"films\"}}function k(r,L){const D=r.mimeType===q,U=e.hrefFor(r),_=r.link?le(r.link):\"\",B=_e[r.mimeType],V=f(r),N=V&&fe.has(b(r)),T=!D&&x.display_size?ne(r.size):\"\",O=x.display_time?at(r.modifiedTime):\"\",Ie=D?\"\":`\n        <button class=\"btn btn-ghost btn-icon act\" data-act=\"copy\" title=\"Copy link\">${h(\"link\")}</button>\n        ${x.display_download?B?`<a class=\"btn btn-ghost btn-icon act\" href=\"${c(_)}&fmt=${B.formats[0]}\" title=\"Export as ${B.formats[0].toUpperCase()}\" download>${h(\"download\")}</a>`:`<a class=\"btn btn-ghost btn-icon act\" href=\"${c(_)}\" title=\"Download\" download>${h(\"download\")}</a>`:\"\"}`,Jt=U?`href=\"${c(U)}\"`:'href=\"#\" data-open=\"1\"',zn=V?`<input type=\"checkbox\" class=\"check row-check\"${N?\" checked\":\"\"} aria-label=\"Select ${c(r.name)}\">`:'<span class=\"check-gap\"></span>',bt=J(r),vt=bt===\"image\"||bt===\"video\"?ge(se(r)):\"\";return s!==\"list\"?`<div class=\"item tile${D?\" folder\":\"\"}${N?\" selected\":\"\"}\" data-idx=\"${L}\">\n  <a class=\"tile-media t-${bt}\" ${Jt}>${kt(r)}${vt}${bt===\"video\"&&vt?`<span class=\"tile-play\">${h(\"play\")}</span>`:\"\"}</a>\n  <div class=\"tile-body\">\n    ${V?zn:\"\"}\n    <a class=\"tile-name\" ${Jt} title=\"${c(r.name)}\">${c(r.name)}</a>\n    <div class=\"tile-meta\">${c([T,O].filter(Boolean).join(\" \\xB7 \"))}</div>\n  </div>\n  <div class=\"tile-acts\">${Ie}</div>\n</div>`:`<div class=\"item row${N?\" selected\":\"\"}\" data-idx=\"${L}\">\n  ${zn}\n  <a class=\"row-name\" ${Jt} title=\"${c(r.name)}\"><i class=\"row-icon${vt?\" pic\":\"\"}\">${kt(r)}${vt}</i><span>${c(r.name)}</span></a>\n  <span class=\"col-size muted\">${c(T)}</span>\n  <span class=\"col-date muted\">${c(O)}</span>\n  <span class=\"row-acts\">${Ie}</span>\n</div>`}function H(){const r=new Map(C.map((T,O)=>[T,O])),L=T=>T.mimeType===q?ye(T,l(T)).film||ye(T,l(T)).seasonFolder:J(T)===\"video\",D=C.filter(T=>T.mimeType===q&&!L(T)),U=C.filter(T=>T.mimeType!==q&&!L(T)),_=C.filter(T=>T.mimeType===q&&L(T));let B=Re(C.filter(T=>T.mimeType!==q&&L(T)),l),V;o.kind===\"season\"?(G.sort.by===\"name\"&&(B=B.sort((T,O)=>G.sort.dir*(T.info.ep-O.info.ep))),V=`<div class=\"episodes\">${B.map(T=>En(T,e.hrefFor(T.files[0]),Le(o.info,o.season))).join(\"\")}</div>`):V='<div class=\"posters\">'+_.map(T=>{const O=ye(T,l(T));return O.seasonFolder?Fe({href:e.hrefFor(T),title:T.name,keepTitle:!0,info:{...o.info,film:o.kind===\"show\"},icon:\"folder\",meta:\" \"}):Fe({href:e.hrefFor(T),title:O.title,keepTitle:!!O.season,info:O,tip:T.name,icon:\"folder\",meta:O.season?\"Season \"+O.season:\"\"})}).join(\"\")+B.map(({info:T,files:[O,...Ie]})=>Fe({href:e.hrefFor(O)||\"#\",key:Y(e.hrefFor(O)||\"\"),info:T,tip:O.name,img:se(O),title:T.film?T.title:O.name,tag:[ie(O).label,Ie.length?`${Ie.length+1} versions`:\"\"].filter(Boolean).join(\" \\xB7 \"),meta:T.ep?T.label:\"\"})).join(\"\")+\"</div>\";const N=T=>T.map(O=>k(O,r.get(O))).join(\"\");return o.kind===\"season\"&&D.push(..._),D.length&&(V=`<div class=\"folder-grid\">${N(D)}</div>`+V),U.length&&(s=\"list\",V+=`<h2 class=\"other-files\">Other files</h2>${N(U)}`,s=\"poster\"),V}function I(){const r=u(\"#hero\");if(s!==\"poster\"||!o?.info){r.innerHTML=\"\";return}const L=Pt(o.info,o.season);if(r.dataset.for===L&&r.innerHTML)return;const D=_=>{if(n!==A||s!==\"poster\")return;if(!_){r.innerHTML=\"\";return}r.dataset.for=L;const B=o.kind===\"season\"?Re(t.items.filter(O=>J(O)===\"video\"),l).sort((O,Ie)=>O.info.ep-Ie.info.ep):[],V=W.read(Pe),N=B.map(O=>Y(e.hrefFor(O.files[0]))),T=Math.max(0,N.findIndex(O=>de(O))>=0?N.findIndex(O=>de(O)):N.findIndex(O=>!V[O]));r.innerHTML=dn({backdrop:_.backdrop,title:_.title,sub:o.kind===\"season\"?\"Season \"+o.season:\"\",art:`<div class=\"hero-poster\">${h(\"film\")}${ge(rn(_.poster))}</div>`,facts:[pn(_),Xe(_.year),Xe(He(_.runtime)),Xe(B.length?Se(B.length,\"episode\"):\"\")],genres:_.genres,plot:_.plot,actions:`<div class=\"film-actions\">${B.length&&!x.disable_player?`<a class=\"btn btn-primary play\" href=\"${c(un(N[T])+\"&play=1\")}\">${h(\"play\")}${de(N[T])?\"Resume\":\"Play\"} E${B[T].info.ep}</a>`:\"\"}${_.trailer?`<button class=\"btn\" type=\"button\" data-trailer=\"${c(_.trailer)}\">${h(\"film\")}Trailer</button>`:\"\"}</div>`}),o.kind===\"season\"&&X()},U=Le(o.info,o.season);U!==void 0?D(U):Ne(o.info,o.season).then(D)}let C=[];function R(){n===A&&(o=P(),s=o?G.media:G.view,[\"list\",\"grid\"].concat(o?\"poster\":[]).includes(s)||(s=o?\"poster\":\"list\"),d.className=\"listing \"+s,re(\"[data-view]\").forEach(r=>{r.classList.toggle(\"active\",r.dataset.view===s),r.dataset.view===\"poster\"&&(r.hidden=!o)}),re(\"[data-sort]\").forEach(r=>{r.classList.toggle(\"on\",G.sort.by===r.dataset.sort),r.classList.toggle(\"up\",G.sort.dir>0)}),X(),I())}function X(){C=S(),!t.items.length&&t.done?p.innerHTML=e.emptyHtml||xe(\"folder\",\"This folder is empty\"):!C.length&&i?p.innerHTML=xe(\"search\",\"No matches\",`Nothing here matches \\u201C${i}\\u201D.`):(p.innerHTML=(s===\"poster\"?H():C.map(k).join(\"\"))+(t.done?\"\":Et(2)),Ge(p));const r=t.items.filter(_=>_.mimeType===q).length,L=t.items.length-r,D=t.items.reduce((_,B)=>_+(+B.size||0),0),U=[];r&&U.push(Se(r,\"folder\")),L&&U.push(Se(L,\"file\")),x.display_size&&D&&U.push(ne(D)),u(\"#count\").textContent=U.join(\" \\xB7 \")+(t.done?\"\":\" \\u2026\"),m(),Ce()}async function y(){if(!(a||t.done||n!==A)){a=!0,ve(!0);try{const r=await e.fetchPage(t.next,t.index);if(n!==A)return;if(r?.error?.code===401){t.done=!0,e.onPassword?.(r.error.lock);return}const L=r?.data?.files||[];t.items.push(...L),t.next=r.nextPageToken||null,t.index=(r.curPageIndex||0)+1,t.done=!t.next,e.cacheKey&&it.set(e.cacheKey,{...t,items:t.items.slice(),t:Date.now()}),R(),t.done&&e.onDone?.(t.items)}catch(r){if(n!==A)return;t.items.length?Q(r.message,\"error\"):p.innerHTML=Oe(r),t.done=!0}finally{a=!1,ve(!1)}!t.done&&n===A&&K(u(\"#sentinel\"))&&y()}}function K(r){return r?r.getBoundingClientRect().top<innerHeight+600:!1}const j=new IntersectionObserver(r=>{r.some(L=>L.isIntersecting)&&y()},{rootMargin:\"600px\"});j.observe(u(\"#sentinel\"));const F=()=>{n!==A&&j.disconnect()};window.addEventListener(\"popstate\",F,{once:!0}),u(\"#filter\").addEventListener(\"input\",r=>{i=r.target.value.trim().toLowerCase(),X()}),u(\"#sort\").addEventListener(\"change\",r=>{const[L,D]=r.target.value.split(\":\");G.sort={by:L,dir:+D},R()}),re(\"[data-sort]\").forEach(r=>r.addEventListener(\"click\",()=>{const{by:L,dir:D}=G.sort;G.sort={by:r.dataset.sort,dir:L===r.dataset.sort?-D:L===\"name\"?-1:1},u(\"#sort\").value=`${G.sort.by}:${G.sort.dir}`,R()})),re(\"[data-view]\").forEach(r=>r.addEventListener(\"click\",()=>{o?G.media=r.dataset.view:G.view=r.dataset.view,R()})),d.addEventListener(\"change\",r=>{r.target.id===\"select-all\"?r.target.checked?rt():(C.forEach(L=>v(L,!1)),Ce()):r.target.classList.contains(\"row-check\")&&(v(w(r.target.closest(\".item\")),r.target.checked),Ce())}),p.addEventListener(\"click\",r=>{if(!lt()||r.target.closest(\".row-check, [data-act], [download]\"))return;const L=r.target.closest(\".item, a.tile, a.ep\"),D=L&&w(L);D&&(r.preventDefault(),r.stopPropagation(),f(D)&&(v(D,!fe.has(b(D))),Ce()))}),d.addEventListener(\"click\",r=>{const L=r.target.closest(\".item\");if(!L)return;const D=C[+L.dataset.idx];if(!D)return;if(r.target.closest(\"[data-act]\")?.dataset.act===\"copy\"){r.preventDefault(),je(le(D.link));return}r.target.closest(\"[data-open]\")&&e.onOpen&&(r.preventDefault(),e.onOpen(D))}),t.items.length&&(R(),t.done&&e.onDone?.(t.items)),y()}async function hn(e,n){await Promise.all([ae(\"https://cdn.jsdelivr.net/npm/marked@13.0.3/marked.min.js\"),ae(\"https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js\")]),e.innerHTML=window.DOMPurify.sanitize(window.marked.parse(n)),e.hidden=!1}function gn(e){const n=A,t=i=>e.find(o=>o.name.toLowerCase()===i&&o.link),a=[];if(x.render_head_md){const i=t(\"head.md\");i&&a.push([i,\"#head-md\"])}if(x.render_readme_md){const i=t(\"readme.md\");i&&a.push([i,\"#readme-md\"])}a.forEach(async([i,o])=>{try{const s=\"gdi-md:\"+i.name+i.modifiedTime+i.size;let l=sessionStorage.getItem(s);if(l===null){const p=await fetch(wt(i.link));if(!p.ok)return;l=await p.text();try{sessionStorage.setItem(s,l)}catch{}}n===A&&await hn(u(o),l)}catch{}})}function Jn(){const e=z;if(e.fallback){he(\"Shared folder\"),be().innerHTML=Ot(dt([{label:\"Home\",href:\"/\",icon:\"home\"},{label:\"Shared folder\"}]));const i=Ae(e.id);Rt({fetchPage:(o,s)=>ke(\"/0:fallback\",{id:e.id,type:\"folder\",page_token:o,page_index:s,password:sessionStorage.getItem(i)||\"\"}),onPassword:()=>Nt(u(\"#items\"),i),hrefFor:o=>`/fallback?id=${encodeURIComponent(o.id)}${o.mimeType===q?\"\":\"&a=view\"}`,cacheKey:\"fb:\"+e.id,cached:Je(\"fb:\"+e.id),onDone:gn});return}const n=e.path.split(\"/\").filter(Boolean);he(n.length?ze(n[n.length-1]):oe[e.drive]),be().innerHTML=Ot(Tt(e.drive,e.path,!1));const t=location.pathname,a=De(e.path);e.path===\"/\"&&Qn(e.drive),Rt({fetchPage:(i,o)=>ke(t,{page_token:i,page_index:o,password:xt(t)}),hrefFor:i=>t+encodeURIComponent(i.name)+(i.mimeType===q?\"/\":\"?a=view\"),segs:()=>a,cacheKey:\"p:\"+t,cached:Je(\"p:\"+t),onDone:gn,onPassword:i=>Nt(u(\"#items\"),Ae(`/${e.drive}:${i||e.path}`))})}async function Qn(e){if(x.home_rows===!1)return;const n=A,t=u(\"#rows\");t.innerHTML=mn(e),Ge(t);const a=\"recent:\"+e;let i=Je(a)?.items;if(!i){const s=await ke(`/${e}:recent`,{},1).catch(()=>null);i=s?.files||[],s&&it.set(a,{items:i,done:!0,t:Date.now()})}if(n!==A)return;const o=new Map;Re(i,s=>De(s.path)).forEach(s=>{const l=s.info.ep?ce(s.info.title):s;o.has(l)||o.set(l,s)}),!(o.size<3)&&(t.insertAdjacentHTML(\"beforeend\",mt(\"Recently added\",[...o.values()].map(({info:s,files:[l]})=>Fe({href:l.path+\"?a=view\",key:l.path,info:s,img:se(l),title:s.film?s.title:l.name.replace(/\\.[^.]+$/,\"\"),tip:l.name,tag:ie(l).label,meta:s.label})))),Ge(t))}function Je(e){const n=it.get(e);return!n||Date.now()-n.t>300*1e3?null:{items:n.items.slice(),next:n.next,index:n.index,done:n.done}}function Nt(e,n){const t=sessionStorage.getItem(n)!==null;sessionStorage.removeItem(n),e.innerHTML=`<form class=\"password-form\" id=\"pw-form\">${h(\"lock\")}<h3>${t?\"Wrong password, try again\":\"This folder is password protected\"}</h3>\n      <input type=\"password\" class=\"input\" id=\"pw\" placeholder=\"Password\" autofocus required>\n      <button class=\"btn btn-primary\">Unlock</button></form>`,u(\"#pw-form\").addEventListener(\"submit\",a=>{a.preventDefault(),sessionStorage.setItem(n,u(\"#pw\").value),Ke()})}function Zn(){const e=z;he(\"Search: \"+e.q),be().innerHTML=Ot(`<div class=\"page-head\"><h1>Results for \\u201C${c(e.q)}\\u201D</h1><p class=\"muted\">in ${c(oe[e.drive]||\"Drive\")}</p></div>`),u(\"#filter\").placeholder=\"Filter results\",Rt({fetchPage:(n,t)=>ke(`/${e.drive}:search`,{q:e.q,page_token:n,page_index:t}),hrefFor:n=>n.path?n.path+(n.mimeType===q?\"\":\"?a=view\"):null,onOpen:ea,segs:n=>De((n.path||\"/\").replace(/\\/$/,\"\")),mixed:!0,emptyHtml:xe(\"search\",\"No results\",`Nothing matched \\u201C${e.q}\\u201D. Try fewer or different words.`)})}async function ea(e){const n=e.mimeType===q,t=`/fallback?id=${encodeURIComponent(e.id)}${n?\"\":\"&a=view\"}`;ve(!0);try{const a=await fetch(`/${e.rootIdx>=0?e.rootIdx:z.drive}:id2path`,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({id:e.id})}),i=await a.json().catch(()=>({}));if(a.ok&&i.path)return ee(i.path+(n?\"\":\"?a=view\"))}catch{}finally{ve(!1)}ee(t)}const we=e=>{const n=Math.floor(e/3600),t=Math.floor(e/60)%60,a=String(Math.floor(e%60)).padStart(2,\"0\");return n?`${n}:${String(t).padStart(2,\"0\")}:${a}`:`${t}:${a}`},se=(e,n)=>e.hasThumbnail&&e.link?Qt(e.link)+\"&thumb=\"+(n?2:1):\"\";let $e=null;async function ta(){const e=z,n=A,t=location.pathname+(e.fallback?\"?id=\"+e.id:\"\");if($e?.key===t&&Date.now()-$e.t<600*1e3)return he($e.file.name),Ut($e.file,n);const a=e.fallback?\"\":ze(e.path.split(\"/\").pop()),i=e.fallback?null:Je(\"p:\"+location.pathname.replace(/[^/]*$/,\"\"))?.items.find(s=>s.name===a&&s.link);if(i)return $e={key:t,file:i,t:Date.now()},he(a),Ut(i,n);he(a||\"File\"),be().innerHTML=`${Ft()}\n<section class=\"viewer card\"><div class=\"viewer-head\">${Et(1)}</div><div class=\"viewer-body\"><div class=\"spinner\"></div></div></section>`,ve(!0);let o;try{o=e.fallback?await ke(\"/0:fallback\",{id:e.id,password:sessionStorage.getItem(Ae(e.id))||\"\"}):await ke(location.pathname,{password:xt(location.pathname)})}catch(s){n===A&&(u(\".viewer\").outerHTML=`<section class=\"card\">${Oe(s)}</section>`);return}finally{ve(!1)}if(n===A){if(o.error?.code===401)return Nt(u(\".viewer\"),Ae(e.fallback?e.id:`/${e.drive}:${o.error.lock}`));if(o.mimeType===q)return ee(location.pathname+\"/\",!0);he(o.name),$e={key:t,file:o,t:Date.now()},Ut(o,n)}}const Ft=()=>{const e=st();return e.fallback?dt([{label:\"Home\",href:\"/\",icon:\"home\"},{label:\"File\"}]):Tt(e.drive,e.path,!0)};function Ut(e,n){const t=J(e)===\"video\";if(t&&z.play&&!x.disable_player)return da(e,n);if(t)return ra(e,n);be().innerHTML=Ft()+'<section class=\"viewer\"></section>',pa(e,n)}const bn=(e=>/android/i.test(e)?\"android\":/iphone|ipad|ipod/i.test(e)||/macintosh/i.test(e)&&navigator.maxTouchPoints>1?\"ios\":/macintosh/i.test(e)?\"mac\":/windows/i.test(e)?\"windows\":\"linux\")(navigator.userAgent);function na(e,n,t){const a=encodeURIComponent(e),i=encodeURIComponent(n),o=b=>e.replace(/^(https?):\\/\\/(.*)$/,(f,g,v)=>`intent://${v}#Intent;scheme=${g};${b}S.title=${i};end`),s=b=>o(`action=android.intent.action.VIEW;type=${t}/*;${b?`package=${b};`:\"\"}`),l={label:\"VLC\",note:\"Playlist file\",file:\"xspf\"},p={label:\"mpv\",note:\"Needs mpv-handler\",href:\"mpv-handler://play/\"+btoa(e).replace(/\\+/g,\"-\").replace(/\\//g,\"_\").replace(/=+$/,\"\")},d={label:\"Other player\",note:\"Playlist file\",file:\"m3u8\"};return{android:[{label:\"VLC\",href:s(\"org.videolan.vlc\")},{label:\"MX Player\",href:s(\"com.mxtech.videoplayer.ad\")},{label:\"MX Player Pro\",href:s(\"com.mxtech.videoplayer.pro\")},{label:\"mpv\",href:s(\"is.xyz.mpv\")},{label:\"1DM\",href:o(\"component=idm.internet.download.manager/idm.internet.download.manager.Downloader;\")},{label:\"Other app\",href:s(\"\")}],ios:[{label:\"VLC\",href:\"vlc-x-callback://x-callback-url/stream?url=\"+a},{label:\"Infuse\",href:`infuse://x-callback-url/play?url=${a}&filename=${i}`},{label:\"nPlayer\",href:\"nplayer-\"+e}],mac:[l,{label:\"IINA\",href:\"iina://weblink?url=\"+a},p,d],windows:[l,{label:\"PotPlayer\",href:\"potplayer:\"+e},p,d],linux:[l,p,d]}[bn]}const vn=(e,n,t)=>`<div class=\"menu\"><button class=\"btn\" type=\"button\" data-menu>${h(\"external\")}Open in${h(\"down\",\"sm\")}</button>\n          <div class=\"menu-pop${t?\" right\":\"\"}\">${na(n,e.name,J(e)===\"audio\"?\"audio\":\"video\").map(a=>{const i=`<span>${c(a.label)}</span>${a.note?`<small>${c(a.note)}</small>`:\"\"}`;return a.file?`<button class=\"menu-item\" type=\"button\" data-playlist=\"${a.file}\" data-url=\"${c(n)}\" data-name=\"${c(e.name)}\">${i}</button>`:`<a class=\"menu-item\" href=\"${c(a.href)}\" data-native data-app=\"${c(a.label)}\">${i}</a>`}).join(\"\")}\n          <hr class=\"menu-sep\"><button class=\"menu-item\" type=\"button\" data-stream=\"${c(n)}\"><span>Copy stream link</span></button></div></div>`;function yn(e,n,t){const a=n.map(o=>({url:o.url,title:o.name.replace(/[\\r\\n]+/g,\" \")})),i=e===\"xspf\"?`<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<playlist version=\"1\" xmlns=\"http://xspf.org/ns/0/\"><trackList>${a.map(o=>`<track><location>${c(o.url)}</location><title>${c(o.title)}</title></track>`).join(`\n`)}</trackList></playlist>\n`:`#EXTM3U\n${a.map(o=>`#EXTINF:-1,${o.title}\n${o.url}\n`).join(\"\")}`;wn(`${t}.${e}`,i,e===\"xspf\"?\"application/xspf+xml\":\"application/vnd.apple.mpegurl\"),Q(`Open the downloaded file to play it${e===\"xspf\"?\" in VLC\":\"\"}`,\"ok\",5e3)}function wn(e,n,t=\"text/plain\"){const a=document.createElement(\"a\");a.href=URL.createObjectURL(new Blob([n],{type:t})),a.download=e.replace(/[\\\\/:*?\"<>|\\r\\n]+/g,\" \").trim(),a.click(),setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}function $n(e){const n=new AbortController,t=()=>{clearTimeout(a),n.abort()},a=setTimeout(()=>{n.abort(),document.hasFocus()&&Q(`Nothing opened? ${e} may not be installed here`,\"error\",5e3)},2500);window.addEventListener(\"blur\",t,{signal:n.signal}),document.addEventListener(\"visibilitychange\",t,{signal:n.signal})}document.addEventListener(\"click\",e=>{const n=e.target.closest?.(\"[data-playlist], [data-app], [data-stream]\");if(!n)return;const{playlist:t,url:a,name:i,app:o,stream:s}=n.dataset;t?yn(t,[{url:a,name:i}],i.replace(/\\.[^.]+$/,\"\")):s?je(s,\"Stream link copied\"):$n(o)});const Bt=e=>J(e)===\"video\"&&me(e)!==\"m3u8\"||J(e)===\"audio\",kn=e=>e.link&&!(J(e)===\"video\"&&x.disable_video_download)&&!(J(e)===\"audio\"&&x.disable_audio_download);function xn(e){if(x.disable_video_download&&x.disable_audio_download)return\"\";const n={android:[[\"m3u8\",\"Playlist file\",\"VLC, MX Player, mpv\"]],ios:[[\"infuse\",\"Infuse\",\"\"],[\"m3u8\",\"Playlist file\",\"VLC\"]]}[bn]||[[\"xspf\",\"VLC\",\"Playlist file\"],[\"m3u8\",\"Other player\",\"Playlist file\"]];return`<div class=\"menu\"><button class=\"btn${e?\" btn-sm\":\"\"}\" type=\"button\" data-menu title=\"Play all in another player\">${h(\"external\")}<span>${e?\"Open in\":\"Play all in\"}</span>${h(\"down\",\"sm\")}</button><div class=\"menu-pop${e?\" up\":\"\"}\">${n.map(([t,a,i])=>`<button class=\"menu-item\" type=\"button\" data-bulk=\"${t}\"><span>${a}</span>${i?`<small>${i}</small>`:\"\"}</button>`).join(\"\")}</div></div>`}const Ln=300;async function aa(e){const n=A,t={files:[],folders:0,locked:0,failed:0,cut:!1};let a=5;const i=[],o=async l=>{if(++t.folders>Ln||n!==A)return t.cut=!0,[];a?a--:await new Promise(p=>i.push(p));try{return await Cn(l.href)}catch(p){return p.locked?t.locked++:t.failed++,[]}finally{i.length?i.shift()():a++}},s=async l=>{const p=await Promise.all(l.filter(d=>d.mimeType===q).map(async d=>s(await o(d))));return l.filter(d=>d.mimeType!==q).concat(...p)};return t.files=await s(e),t}let Me=null;const Mn=e=>Me?.kind===e&&Me.items.some(n=>Y(n.href)===Y(location.pathname+location.search))?Me.items:null;let Vt=!1;async function Tn(e,n){if(Vt||!n.length)return;Vt=!0;const t=A;n.some(f=>f.mimeType===q)&&(ve(!0),Q(\"Looking through the folders\\u2026\"));const i=await aa(n).finally(()=>{Vt=!1,t===A&&ve(!1)});if(t!==A)return;const{files:o}=i,s=z.page===\"list\"&&!z.fallback?sa().pop()||oe[z.drive]:\"Playlist\",l=[i.locked?Se(i.locked,\"locked folder\")+\" left out\":\"\",i.failed?Se(i.failed,\"folder\")+\" could not be read\":\"\",i.cut?`Only the first ${Ln} folders are included`:\"\"].filter(Boolean).join(\". \");if(e===\"download\"){const f=o.filter(kn);return f.length?ia(f,l,s):Q(\"Nothing to download here\",\"error\")}if(e===\"copy\"){const f=o.filter(g=>g.link).map(g=>le(g.link));return f.length?je(f.join(`\n`),Se(f.length,\"link\")+\" copied\"):Q(\"No files here\",\"error\")}const p=new Set(Re(o.filter(f=>J(f)===\"video\"&&Bt(f)),f=>De(f.href||\"\")).map(f=>Ze(f.files))),d=o.filter(f=>p.has(f)||J(f)===\"audio\");if(e===\"play\"){const f=d.some($=>$.href&&p.has($))?\"video\":\"audio\",g=o.filter($=>$.href&&Bt($)&&J($)===f),v=d.find($=>$.href&&J($)===f);return v?(l&&Q(l,\"error\",5e3),Me={kind:f,items:g,start:!0},z.fallback||($e={key:Y(v.href),file:v,t:Date.now()}),ee(v.href+(f===\"video\"?\"&play=1\":\"\"))):Q(\"No videos or music here\",\"error\")}const b=d.filter(kn).map(f=>({url:le(f.link),name:f.name}));if(!b.length)return Q(\"No videos or music here\",\"error\");e===\"infuse\"?($n(\"Infuse\"),location.href=\"infuse://x-callback-url/play?\"+b.slice(0,50).map(f=>`url=${encodeURIComponent(f.url)}&filename=${encodeURIComponent(f.name)}`).join(\"&\")):yn(e,b,s),l&&Q(l,\"error\",5e3)}function ia(e,n,t){const a=l=>le(l.link)+(_e[l.mimeType]?\"&fmt=\"+_e[l.mimeType].formats[0]:\"\"),i=l=>{const p=new URL(a(l)).origin===location.origin,d=document.createElement(p?\"a\":\"iframe\");p?(d.href=a(l),d.download=\"\"):(d.hidden=!0,d.src=a(l)),document.body.appendChild(d),p?(d.click(),d.remove()):setTimeout(()=>d.remove(),6e4)};if(e.length===1)return i(e[0]);const o=e.reduce((l,p)=>l+(+p.size||0),0),s=At(`<h2>Download ${e.length.toLocaleString()} files?</h2>\n      <p>${c([o?ne(o)+\" in total\":\"\",n].filter(Boolean).join(\". \"))}</p>\n      <p class=\"muted\">Your browser may ask you to allow several downloads. All files are saved in one folder.</p>\n      <div class=\"modal-acts\"><button class=\"btn btn-primary\" type=\"button\" data-go>${h(\"download\")}Download files</button><button class=\"btn\" type=\"button\" data-links>${h(\"text\")}Save links as a file</button></div>\n      <p class=\"film-note\">For many or very large files, save the links and add them to a download manager such as IDM, JDownloader, aria2 or 1DM. It can continue after a break.</p>`,\"ask\");s.addEventListener(\"click\",async l=>{if(l.target.closest(\"[data-links]\")&&(s.close(),wn(t+\" links.txt\",e.map(a).join(`\n`)+`\n`),Q(\"Add the file to your download manager\",\"ok\",5e3)),!l.target.closest(\"[data-go]\"))return;s.close();const p=Q(`Starting ${e.length} downloads. Keep this page open`,\"ok\",e.length*1e3+1500);for(let d=0;d<e.length;d++)i(e[d]),u(\"span\",p).textContent=d+1<e.length?`Started ${d+1} of ${e.length} downloads. Keep this page open`:\"All downloads started\",d+1<e.length&&await yt(1e3)})}const sa=()=>(z.path||\"\").split(\"/\").filter(Boolean).map(ze),Ue=()=>location.pathname+(z.fallback?`?id=${encodeURIComponent(z.id)}&a=view`:\"?a=view\"),oa=new Intl.DateTimeFormat(void 0,{hour:\"numeric\",minute:\"2-digit\"}),Qe=()=>z.fallback?[]:De(location.pathname);function En(e,n,t,a){const i=e.files[0],o=(t?.episodes||[]).find(b=>b.n===e.info.ep)||{},s=Y(n||\"\"),l=de(s),p=W.read(Pe)[s],d=pt(i)||t?.runtime;return`<a class=\"ep${a?\" current\":\"\"}\" href=\"${c(n)}\" title=\"${c(i.name)}\">\n  <span class=\"tile-media\">${h(\"film\")}${ge(o.image||se(i))}<span class=\"tile-play\">${h(\"play\")}</span>${l?.d?`<span class=\"bar\"><i style=\"width:${(l.t/l.d*100).toFixed(1)}%\"></i></span>`:p?`<span class=\"tile-seen\" title=\"Watched\">${h(\"check\")}</span>`:\"\"}</span>\n  <span class=\"ep-text\"><b>${e.info.ep}. ${c(o.title||e.info.sub||\"Episode \"+e.info.ep)}</b><span class=\"muted\">${c([He(d),e.files.map(b=>ie(b).label).filter(Boolean).join(\", \"),x.display_size?ne(i.size):\"\"].filter(Boolean).join(\" \\xB7 \"))}</span>${o.plot?`<span class=\"ep-plot\">${c(o.plot)}</span>`:\"\"}</span></a>`}function ra(e,n){const t=ye(e,Qe()),a=!x.disable_player,i=le(e.link),o=gt(),s={d:Le(t,t.season),versions:[e],groups:[],subs:[]};be().innerHTML='<div class=\"film\"><div id=\"film-top\"></div><div id=\"film-eps\"></div><div id=\"film-info\"></div><div id=\"film-more\"></div></div>';const l=u(\".film\");function p(){const g=s.d||{},v=t.ep&&(g.episodes||[]).find(y=>y.n===t.ep),$=a&&te.remember_position!==!1?Sn(s.versions,o):null,w=pt(e)||(t.ep?0:g.runtime)||g.runtime||Math.round(($?.d||0)/60),m=w&&$?Math.max(1,w-Math.round($.t/60)):w,E=c(Ue()+\"&play=1\"),S=x.poster||se(e,!0),P=!g.poster&&(s.d!==void 0||!S),k=`${h(\"film\")}${ge(P?S:rn(g.poster))}`,H=W.read(Pe)[o],I=W.read(Ye)[o],C=Ct(s.versions),R=(te.player||\"movi\")!==\"movi\"&&/^(mkv|avi|wmv|flv|rmvb?|asf)$/.test(me(e)),X=[...new Set([ie(e).label,...t.tags.filter(y=>!/^\\d+p$|^4k$|^uhd$/i.test(y))].filter(Boolean))];u(\"#film-top\").innerHTML=dn({crumbs:z.fallback?dt([{label:\"Home\",href:\"/\",icon:\"home\"},{label:t.title}]):Tt(z.drive,z.path,!0),backdrop:g.backdrop,wide:P,title:g.title||t.title,art:a?`<a class=\"hero-poster${s.d===void 0?\" loading\":\"\"}\" href=\"${E}\" aria-label=\"Play\">${k}<span class=\"film-play\">${h(\"play\")}</span></a>`:`<div class=\"hero-poster\">${k}</div>`,sub:t.ep?[t.label,v?.title||t.sub].filter(Boolean).join(\" \\xB7 \"):\"\",facts:[pn(s.d),Xe(t.ep&&v?.date?at(v.date):g.year||t.year),Xe(He(w)),...X.map(y=>`<b class=\"tag\">${c(y)}</b>`),a&&m?`<span title=\"If you start now\">Ends at ${c(oa.format(Date.now()+m*6e4))}</span>`:\"\"],genres:g.genres,plot:v?.plot||g.plot,actions:`${s.versions.length>1?`<div class=\"versions\" role=\"group\" aria-label=\"Quality\"><span>Quality</span>${s.versions.map((y,K)=>`<a class=\"chip${y.name===e.name?\" on\":\"\"}\" href=\"${c(y.href)}\" data-version title=\"${c(y.name)}\">${c(C[K])}${x.display_size&&!C[K].includes(\"\\xB7\")?`<small>${c(ne(y.size))}</small>`:\"\"}</a>`).join(\"\")}</div>`:\"\"}\n      <div class=\"film-actions\">\n        ${a?`<a class=\"btn btn-primary play\" href=\"${E}\">${h(\"play\")}${$?\"Resume\":\"Play\"}</a>`:\"\"}\n        ${g.trailer?`<button class=\"btn\" type=\"button\" data-trailer=\"${c(g.trailer)}\">${h(\"film\")}Trailer</button>`:\"\"}\n        ${x.disable_video_download?\"\":`<a class=\"btn\" href=\"${c(i)}\" download>${h(\"download\")}Download</a>${vn(e,i)}`}\n        ${z.fallback||x.home_rows===!1?\"\":`<button class=\"btn btn-icon toggle${I?\" on\":\"\"}\" type=\"button\" data-do=\"list\" title=\"${I?\"Remove from My list\":\"Add to My list\"}\" aria-pressed=\"${!!I}\">${h(\"bookmark\")}</button>`}\n        <button class=\"btn btn-icon toggle${H?\" on\":\"\"}\" type=\"button\" data-do=\"seen\" title=\"${H?\"Mark as not watched\":\"Mark as watched\"}\" aria-pressed=\"${!!H}\">${h(\"check\")}</button>\n        <div class=\"menu\"><button class=\"btn btn-icon\" type=\"button\" data-menu title=\"More\" aria-label=\"More\">${h(\"more\")}</button><div class=\"menu-pop right\">\n          ${$?`<button class=\"menu-item\" type=\"button\" data-do=\"restart\">${h(\"restart\")}Play from the beginning</button>`:\"\"}\n          ${x.disable_video_download?\"\":`<button class=\"menu-item\" type=\"button\" data-do=\"copy\">${h(\"link\")}Copy download link</button>`}\n          <button class=\"menu-item\" type=\"button\" data-do=\"share\">${h(\"copy\")}Copy page link</button>\n          ${x.movie_info!==!1&&!z.fallback?`<button class=\"menu-item\" type=\"button\" data-do=\"match\">${h(\"search\")}${s.d?\"Wrong title?\":\"Find film details\"}</button>`:\"\"}\n        </div></div>\n      </div>\n      ${$?.d?`<p class=\"hero-left\"><span class=\"bar\"><i style=\"width:${($.t/$.d*100).toFixed(1)}%\"></i></span>${c(we($.t))} of ${c(we($.d))}</p>`:\"\"}\n      ${R?`<p class=\"film-note\">Browsers can't play every ${c(me(e).toUpperCase())} file. If it doesn't play, use \\u201COpen in\\u201D.</p>`:\"\"}`})}function d(){const g=s.d||{},v=[[\"Director\",g.director],[\"Writer\",g.writer],[\"Cast\",g.cast],[\"Country\",g.country],[\"Awards\",g.awards]],{width:$,height:w}=e.videoMediaMetadata||{},m=[[\"Name\",e.name],[\"Size\",ne(e.size)],[\"Picture\",$&&w?`${$} \\xD7 ${w}`:\"\"],[\"Length\",He(pt(e))],[\"Added\",at(e.createdTime||e.modifiedTime)],[\"Subtitles\",s.subs.map(S=>S.name).join(\", \")]],E=(S,P)=>{const k=P.filter(([,H])=>H&&H.length);return k.length?`<div><h2>${S}</h2><dl>${k.map(([H,I])=>`<dt>${H}</dt><dd>${c(Array.isArray(I)?I.join(\", \"):I)}</dd>`).join(\"\")}</dl></div>`:\"\"};u(\"#film-info\").innerHTML=`<section class=\"film-info\">${E(\"Details\",v)}${E(\"File\",m)}</section>`}function b(){const g=E=>E.files.some(S=>S.name===e.name),v=t.ep?s.groups.filter(E=>E.info.ep&&E.info.season===t.season&&ce(E.info.title)===ce(t.title)).sort((E,S)=>E.info.ep-S.info.ep):[];u(\"#film-eps\").innerHTML=v.length>1?`<section class=\"row-section\"><div class=\"row-head\"><h2>Season ${t.season}</h2></div><div class=\"episodes\">${v.map(E=>En(E,E.files[0].href,s.d,g(E))).join(\"\")}</div></section>`:\"\";const $=s.groups.findIndex(g),w=s.groups.slice($+1).concat(s.groups.slice(0,Math.max($,0))).filter(E=>!v.includes(E)).slice(0,40),m=!t.film;u(\"#film-more\").innerHTML=mt(\"More in this folder\",w.map(({info:E,files:[S]})=>Fe({href:S.href,key:Y(S.href),info:E,wide:m,img:se(S),title:E.film?E.title:S.name.replace(/\\.[^.]+$/,\"\"),tip:S.name,tag:ie(S).label,meta:E.label||(m&&x.display_size?ne(S.size):\"\")}))),Ge(u(\"#film-more\"))}const f=g=>v=>{n===A&&g(v)};l.addEventListener(\"click\",g=>{const v=g.target.closest(\"[data-version]\");if(v&&!g.ctrlKey&&!g.metaKey&&!g.shiftKey)return g.preventDefault(),ee(v.getAttribute(\"href\"),!0);const $=g.target.closest(\"[data-do]\")?.dataset.do,w=s.d||{};if($===\"copy\"&&je(i),$===\"share\"&&je(location.origin+Ue(),\"Page link copied\"),$===\"restart\"&&(s.versions.forEach(m=>W.set(ue,m.href?Y(m.href):o)),ee(Ue()+\"&play=1\")),$===\"seen\"){const m=!W.read(Pe)[o];W.set(Pe,o,m&&Date.now(),1e3),m&&W.set(ue,o),Q(m?\"Marked as watched\":\"Marked as not watched\"),p()}if($===\"list\"){const m=!W.read(Ye)[o];W.set(Ye,o,m&&{w:Date.now(),n:w.title||t.title,s:t.label,i:w.poster||\"\"}),Q(m?\"Added to My list\":\"Removed from My list\"),p()}$===\"match\"&&la(t,()=>Ke()),$&&re(\".menu.open\").forEach(m=>m.classList.remove(\"open\"))}),p(),d(),Ne(t,t.season).then(f(g=>{(s.d===void 0||g)&&(s.d=g,p(),d(),t.ep&&b())})),Wt(e).then(f(g=>{s.subs=g,g.length&&d()})).catch(()=>{}),Be(\"video\").then(f(g=>{s.groups=Re(g,Qe),s.versions=s.groups.find(v=>v.files.some($=>$.name===e.name))?.files||[e],s.versions.length>1&&p(),b()})).catch(()=>{})}function la(e,n){const t=At(`<h2>Which title is this?</h2><p class=\"muted\">Your choice is saved in this browser. To set it for every visitor, add the IMDb ID to the file name, like <code>${c(e.title)} {tt1234567}</code>.</p>\n      <form class=\"match-form\"><input class=\"input\" type=\"search\" value=\"${c(e.title)}\" aria-label=\"Title\" autofocus><button class=\"btn btn-primary\">Search</button></form>\n      <div class=\"match-list\"></div>\n      <div class=\"match-end\"><button class=\"btn btn-ghost\" type=\"button\" data-pick=\"none\">Show no details</button>${W.read(Dt)[Ht(e)]?'<button class=\"btn btn-ghost\" type=\"button\" data-pick=\"auto\">Match automatically</button>':\"\"}</div>`,\"match\"),a=u(\".match-list\",t),i=async()=>{a.innerHTML='<div class=\"spinner\"></div>';const o=await fetch(`/${z.drive||0}:movie?${new URLSearchParams({find:u(\".input\",t).value,type:e.type})}`).then(s=>s.json()).catch(()=>({}));a.innerHTML=o.results?.length?o.results.map(s=>`<button type=\"button\" class=\"tile poster\" data-pick=\"${c(s.id)}\" data-type=\"${c(s.type)}\"><span class=\"tile-media\">${h(\"film\")}${ge(s.poster)}</span><span class=\"tile-body\"><span class=\"tile-name\">${c(s.title)}</span><span class=\"tile-meta\">${c([s.year,s.type===\"series\"?\"Series\":\"\"].filter(Boolean).join(\" \\xB7 \"))}</span></span></button>`).join(\"\"):xe(\"search\",\"Nothing found\",\"Try fewer words, or the original title.\")};u(\"form\",t).addEventListener(\"submit\",o=>{o.preventDefault(),i()}),t.addEventListener(\"click\",o=>{const s=o.target.closest(\"[data-pick]\");if(!s)return;const l=s.dataset.pick;W.set(Dt,Ht(e),l===\"auto\"?null:l===\"none\"?\"none\":{id:l,type:s.dataset.type}),t.close(),n()}),i()}document.addEventListener(\"click\",e=>{const n=e.target.closest(\"[data-trailer]\");n&&At(`<iframe src=\"https://www.youtube-nocookie.com/embed/${c(n.dataset.trailer)}?autoplay=1&rel=0\" title=\"Trailer\" allow=\"autoplay; encrypted-media; fullscreen; picture-in-picture\" allowfullscreen></iframe>`,\"trailer\")});function Sn(e,n){return[...e.map(t=>t.href?Y(t.href):n),n].map(de).filter(t=>t&&t.t).sort((t,a)=>a.w-t.w)[0]||null}const ca=`\n.gp{position:absolute;inset:0;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;color:#f3f4f6;text-align:left}\n.gp *{box-sizing:border-box}.gp button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0;text-align:left}\n.gp button:focus-visible{outline:2px solid #fff;outline-offset:2px}.gp svg{width:20px;height:20px;flex:none}\n.gp-corner{position:static}.gp-shade{position:absolute;inset:0;background:rgba(0,0,0,.45)}\n.gp-side{position:absolute;inset:0 0 0 auto;width:min(430px,100%);display:flex;flex-direction:column;background:rgba(24,25,28,.96);animation:gp-in .22s cubic-bezier(.2,.8,.2,1)}\n.gp-side header{display:flex;align-items:center;justify-content:space-between;padding:18px 20px 12px;font-size:17px;font-weight:600}\n.gp-side header button{width:40px;height:40px;border-radius:50%;display:grid;place-items:center}.gp-side header button:hover{background:rgba(255,255,255,.12)}\n.gp-list{overflow:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.25) transparent;padding:0 12px 104px;flex:1;overscroll-behavior:contain}\n.gp-item{display:grid;grid-template-columns:132px minmax(0,1fr);gap:12px;align-items:center;width:100%;padding:8px!important;border-radius:10px}\n.gp-item:hover{background:rgba(255,255,255,.08)!important}.gp-item[aria-current=true]{background:rgba(255,255,255,.13)!important}\n.gp-pic{position:relative;display:grid;place-items:center;aspect-ratio:16/9;border-radius:7px;overflow:hidden;background:#33363b;color:#9aa0a8}\n.gp-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.gp-pic i{position:absolute;left:0;bottom:0;height:3px;background:var(--gp-accent)}\n.gp-item b{display:block;font-weight:550;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.gp small{font-size:12.5px;color:#b4b9c0}\n.gp-card{display:flex;align-items:center;gap:14px;width:min(420px,calc(100vw - 32px));padding:10px;border-radius:14px;background:rgba(24,25,28,.95);box-shadow:0 12px 32px rgba(0,0,0,.4);animation:gp-up .25s cubic-bezier(.2,.8,.2,1)}\n.gp-card .gp-pic{width:136px;flex:none}.gp-card b{display:block;margin:1px 0 9px;font-size:14.5px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}\n.gp-btns{display:flex;gap:8px}.gp .gp-btn{height:34px;padding:0 14px;border-radius:9px;background:rgba(255,255,255,.14);font-weight:550;display:inline-flex;align-items:center;gap:8px}\n.gp .gp-btn:hover{background:rgba(255,255,255,.24)}.gp .gp-btn.main{background:#fff;color:#17181b}.gp .gp-btn.main:hover{background:#e3e5e8}\n.gp-skip{height:44px!important;padding:0 20px!important;border-radius:11px!important;background:#fff!important;color:#17181b!important;font-size:15px;box-shadow:0 8px 24px rgba(0,0,0,.35);animation:gp-up .25s cubic-bezier(.2,.8,.2,1)}\n.gp-still{display:flex;flex-direction:column;justify-content:center;padding:0 40% 0 max(5%,28px);background:linear-gradient(90deg,rgba(0,0,0,.82),rgba(0,0,0,.45) 55%,transparent);animation:gp-fade .5s}\n.gp-still img{max-width:min(320px,60%);max-height:110px;object-fit:contain;object-position:left;margin-bottom:18px}\n.gp-still h2{margin:0 0 6px;font-size:clamp(24px,3.4vw,42px);line-height:1.12;letter-spacing:-.02em}.gp-still h3{margin:0 0 6px;font-size:clamp(17px,1.8vw,22px);font-weight:600}\n.gp-still p{margin:8px 0 0;font-size:clamp(14px,1.25vw,17px);line-height:1.55;max-width:62ch;color:#dfe2e6;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}\n@media(max-width:640px){.gp-still{padding:0 12% 0 24px}.gp-item{grid-template-columns:108px minmax(0,1fr)}.gp-card .gp-pic{width:104px}}\n@keyframes gp-in{from{transform:translateX(40px);opacity:0}}@keyframes gp-up{from{transform:translateY(14px);opacity:0}}@keyframes gp-fade{from{opacity:0}}\n@media(prefers-reduced-motion:reduce){.gp *,.gp{animation:none!important}}`;function ft(e,n=\"\"){const t=document.createElement(\"div\");return t.className=\"gp \"+n,t.style.setProperty(\"--gp-accent\",getComputedStyle(document.documentElement).getPropertyValue(\"--accent\")||\"#2e90d1\"),t.innerHTML=`<style>${ca}</style>${e}`,t}const Kt=\"gdi-quality\";function Ze(e){const n=+localStorage.getItem(Kt)||0;return n&&e.find(t=>ie(t).height<=n)||e[0]}let M=null;const Te=(e,n)=>({title:n?.title||e.title,sub:e.ep?[e.label,(n?.episodes||[]).find(t=>t.n===e.ep)?.title||e.sub].filter(Boolean).join(\" \\xB7 \"):\"\",image:(n?.episodes||[]).find(t=>t.n===e.ep)?.image||on(n?.backdrop)||\"\"}),Ee=()=>M.groups.indexOf(M.group);async function da(e,n){const t=document.createElement(\"div\");t.className=\"theater\";const a=ye(e,Qe());t.innerHTML=`<div class=\"stage\" id=\"preview\"><div class=\"spinner\"></div></div>\n<div class=\"theater-top\"><button class=\"btn btn-ghost btn-icon\" id=\"theater-back\" aria-label=\"Back\">${h(\"back\")}</button><span>${c([a.title,Te(a,Le(a,a.season)).sub].filter(Boolean).join(\" \\xB7 \"))}</span></div>`,be().innerHTML=\"\",document.body.appendChild(t),document.body.classList.add(\"theater-on\");let i;const o=()=>{t.classList.remove(\"idle\"),clearTimeout(i),i=setTimeout(()=>{t.querySelector(\".spinner, .empty, .gp\")||t.classList.add(\"idle\")},3e3)},s=g=>{g.key===\"Escape\"&&!document.fullscreenElement&&!g.defaultPrevented&&qt()};[\"pointermove\",\"pointerdown\",\"keydown\"].forEach(g=>t.addEventListener(g,o)),document.addEventListener(\"keydown\",s),o(),u(\"#theater-back\").addEventListener(\"click\",qt),pe(()=>{clearTimeout(i),document.removeEventListener(\"keydown\",s),document.body.classList.remove(\"theater-on\"),t.remove(),M=null});const l=Mn(\"video\"),p=l||await et(Be(\"video\"),5e3,[]);if(n!==A)return;const d=Re(p.filter(g=>me(g)!==\"m3u8\"),l?g=>De(g.href):Qe);let b=d.find(g=>g.files.some(v=>l?Y(v.href)===Y(location.pathname+location.search):v.name===e.name));b||(b={info:a,files:[e]},d.length=0,d.push(b)),M={file:e,group:b,groups:d,all:!!l,d:Le(a,a.season)},Ne(a,a.season).then(g=>{M?.group===b&&(M.d=g)});const f=u(\"#preview\");ha(f,e,le(e.link),n).catch(g=>{n===A&&(f.innerHTML=Oe(g))})}function qt(){document.fullscreenElement&&document.exitFullscreen().catch(()=>{}),history.state?.film?(ot=Ue(),history.back()):ee(Ue(),!0)}function jn(e,n,t){const a=u(\".theater\"),i=Object.assign(document.createElement(\"div\"),{className:\"sr-only\"});i.setAttribute(\"role\",\"status\"),a.append(i);let o;const s=()=>{clearTimeout(o),o=setTimeout(()=>{i.textContent=`${we(e.currentTime)} of ${we(e.duration||0)}`},700)},l=()=>M.groups[Ee()+1],p=()=>{const k=l();return M.all||M.group.info.ep&&k?.info.ep?k:null},d=(k,H)=>Te(k.info,H).image||se(k.files[0]);let b=\"\",f=null,g;const v=k=>{n.hide(k),b===k&&(b=\"\")};function $(){if(b===\"list\")return v(\"list\");v(\"still\");const k=M.d,H=Ee(),I=ft(`<div class=\"gp-shade\" data-x></div><aside class=\"gp-side\" role=\"dialog\" aria-label=\"Videos in this folder\"><header>${M.all?\"Playing all\":M.group.info.ep?\"Season \"+M.group.info.season:\"In this folder\"}<button data-x aria-label=\"Close\">${h(\"x\")}</button></header><div class=\"gp-list\">${M.groups.map((R,X)=>{const y=Te(R.info,ce(R.info.title)===ce(M.group.info.title)?k:Le(R.info,R.info.season)),K=de(Y(R.files[0].href||\"\"));return`<button class=\"gp-item\" data-i=\"${X}\" aria-current=\"${X===H}\"><span class=\"gp-pic\">${h(\"film\")}${ge(y.image&&R.info.ep?y.image:se(R.files[0])||y.image)}${K?.d?`<i style=\"width:${K.t/K.d*100}%\"></i>`:\"\"}</span><span><b>${c(R.info.ep?y.sub.replace(/^S\\d+ E(\\d+)( · )?/,(j,F,r)=>r?F+\". \":\"Episode \"+F):y.title)}</b><small>${c([He(pt(R.files[0])),R.files.map(j=>ie(j).label).filter(Boolean).join(\", \"),X===H?\"Playing\":\"\"].filter(Boolean).join(\" \\xB7 \"))}</small></span></button>`}).join(\"\")}</div></aside>`);I.addEventListener(\"click\",R=>{if(R.stopPropagation(),R.target.closest(\"[data-x]\"))return v(\"list\");const X=R.target.closest(\"[data-i]\");X&&(v(\"list\"),+X.dataset.i!==Ee()&&t(+X.dataset.i))}),n.show(\"list\",I,\"fill\"),b=\"list\";const C=u(\"[aria-current=true]\",I);C?.scrollIntoView({block:\"center\"}),C?.focus({preventScroll:!0})}function w(){const k=p();if(!k||f===M.group||b===\"next\"||(b===\"skip\"&&v(\"skip\"),b))return;const H=Te(k.info,M.d),I=ft(`<div class=\"gp-card\" role=\"dialog\" aria-label=\"Up next\"><span class=\"gp-pic\">${h(\"film\")}${ge(d(k,M.d))}</span><span><small>Up next</small><b>${c(H.sub||H.title)}</b><span class=\"gp-btns\"><button class=\"gp-btn main\" data-go>Play now</button><button class=\"gp-btn\" data-no>Hide</button></span></span></div>`,\"gp-corner\");I.addEventListener(\"click\",C=>{C.stopPropagation(),C.target.closest(\"[data-go]\")&&(v(\"next\"),t(Ee()+1)),C.target.closest(\"[data-no]\")&&(f=M.group,v(\"next\"))}),n.show(\"next\",I,\"bottom-end\"),b=\"next\"}function m(k){const H=n.chapters?.()||[],I=H.find((X,y)=>k>=X.start&&k<(X.end||H[y+1]?.start||1/0)-1),C=String(I?.title||\"\").trim(),R=/^(intro|opening|op|title sequence|opening credits|main titles?)\\b/i.test(C)?\"intro\":/\\b(recap|previously)\\b/i.test(C)?\"recap\":/^(end(ing)? credits|credits|ending|outro|ed)\\b/i.test(C)?\"credits\":\"\";return R?{kind:R,end:I.end||H[H.indexOf(I)+1]?.start}:null}function E(){const k=e.currentTime,H=e.duration;if(!M||!H||!isFinite(H))return;const I=m(k);if(p()&&H>40&&(H-k<=20||I?.kind===\"credits\"))return w();if(b===\"next\"&&v(\"next\"),I&&I.end&&I.kind!==\"credits\"){if(b)return;const C=ft(`<button class=\"gp-btn gp-skip\">Skip ${I.kind}${h(\"next\")}</button>`,\"gp-corner\");C.addEventListener(\"click\",R=>{R.stopPropagation(),e.currentTime=I.end,v(\"skip\")}),n.show(\"skip\",C,\"bottom-end\"),b=\"skip\"}else b===\"skip\"&&v(\"skip\")}function S(){clearTimeout(g),b===\"still\"&&v(\"still\"),!(!e.paused||e.ended||!M?.d)&&(g=setTimeout(()=>{if(!M?.d||!e.paused||b||!(e.currentTime>0))return;const{d:k,group:{info:H}}=M,I=Te(H,k),C=(k.episodes||[]).find(R=>R.n===H.ep)?.plot||k.plot;n.show(\"still\",ft(`${k.logo?`<img src=\"${c(k.logo)}\" alt=\"\" referrerpolicy=\"no-referrer\" onerror=\"this.nextElementSibling.hidden=false;this.remove()\"><h2 hidden>${c(I.title)}</h2>`:`<h2>${c(I.title)}</h2>`}${I.sub?`<h3>${c(I.sub)}</h3>`:\"\"}<small>${c([k.year,He(Math.round(e.duration/60)),k.rating?\"IMDb \"+k.rating.toFixed(1):\"\",(k.genres||[]).slice(0,3).join(\", \")].filter(Boolean).join(\"  \\xB7  \"))}</small><p>${c(C)}</p>`,\"gp-still\"),\"fill\",!1),b=\"still\"},5e3))}e.addEventListener(\"timeupdate\",E),[\"pause\",\"play\",\"seeking\"].forEach(k=>e.addEventListener(k,S)),[\"pointermove\",\"pointerdown\",\"keydown\"].forEach(k=>a.addEventListener(k,S));const P=k=>{k.key===\"Escape\"&&b===\"list\"&&(k.preventDefault(),k.stopPropagation(),v(\"list\")),k.key.toLowerCase()===\"e\"&&!k.ctrlKey&&!k.metaKey&&!k.altKey&&M?.groups.length>1&&$(),/^(Arrow(Left|Right)|Home|End|[jl\\d])$/i.test(k.key)&&s()};return document.addEventListener(\"keydown\",P,!0),pe(()=>{clearTimeout(g),clearTimeout(o),document.removeEventListener(\"keydown\",P,!0)}),{toggleList:$,follow:p,sayTime:s,reset(){[\"list\",\"next\",\"skip\",\"still\"].forEach(v),f=null}}}function _n(e){const n=J(e),t=le(e.link),a=_e[e.mimeType],i=n===\"audio\"&&x.disable_audio_download,o=[a?a.name:me(e).toUpperCase(),ne(e.size),at(e.modifiedTime,!0)].filter(Boolean);let s=\"\";return a?s=a.formats.map((l,p)=>`<a class=\"btn${p===0?\" btn-primary\":\"\"}\" href=\"${c(t)}&fmt=${l}\" download>${h(\"download\")}${l.toUpperCase()}</a>`).join(\"\"):i||(s=`<a class=\"btn btn-primary\" href=\"${c(t)}\" download>${h(\"download\")}Download</a>\n        <button class=\"btn\" data-copy=\"${c(t)}\">${h(\"link\")}Copy link</button>\n        ${n===\"audio\"?vn(e,t,!0):\"\"}`),`<div class=\"viewer-title\">${kt(e)}<div><h1 title=\"${c(e.name)}\">${c(e.name)}</h1><p class=\"muted\">${c(o.join(\" \\xB7 \"))}</p></div></div>\n    <div class=\"viewer-actions\">${s}</div>`}function pa(e,n){const t=J(e),a=le(e.link),i=_e[e.mimeType];u(\".viewer\").outerHTML=`<section class=\"viewer card\">\n  <div class=\"viewer-head\">${_n(e)}</div>\n  <div class=\"viewer-body\" id=\"preview\"></div>\n</section>`,u(\".viewer\").addEventListener(\"click\",l=>{const p=l.target.closest(\"[data-copy]\");p&&je(p.dataset.copy)});const o=u(\"#preview\"),s={audio:ga,image:ba,pdf:va,code:ya};i?o.innerHTML=xe(i.icon,\"Export to download\",`${i.name}s can't be previewed here. Choose a format above.`):s[t]&&!(x.disable_player&&t===\"audio\")?Promise.resolve(s[t](o,e,a,n)).catch(l=>{n===A&&(o.innerHTML=Oe(l))}):o.innerHTML=xe(t===\"file\"?\"file\":t,\"No preview available\",t===\"audio\"&&x.disable_audio_download?\"\":\"Download the file to open it.\")}async function Cn(e){const n=e.startsWith(\"/fallback\")&&new URLSearchParams(e.split(\"?\")[1]).get(\"id\"),t=n?\"fb:\"+n:\"p:\"+e,a=Je(t),i=d=>({...d,href:n?`/fallback?id=${encodeURIComponent(d.id)}${d.mimeType===q?\"\":\"&a=view\"}`:e+encodeURIComponent(d.name)+(d.mimeType===q?\"/\":\"?a=view\")}),o=d=>d.map(i).sort((b,f)=>b.name.localeCompare(f.name,void 0,{numeric:!0}));if(a?.done)return o(a.items);const s=[];let l=null,p=0;for(let d=0;d<20;d++){const b={page_token:l,page_index:p},f=n?await ke(\"/0:fallback\",{...b,id:n,type:\"folder\",password:sessionStorage.getItem(Ae(n))||\"\"}):await ke(e,{...b,password:xt(e)});if(f?.error?.code===401)throw Object.assign(new Error(\"Password needed\"),{locked:!0});if(s.push(...f?.data?.files||[]),l=f.nextPageToken,p=(f.curPageIndex||0)+1,!l)break}return it.set(t,{items:s,next:l||null,index:p,done:!l,t:Date.now()}),o(s)}async function Be(e){if(z.fallback)return[];const n=location.pathname.replace(/[^/]*$/,\"\"),t=await Cn(n),a=typeof e==\"function\"?e:i=>J(i)===e;return t.filter(a).sort((i,o)=>i.name.localeCompare(o.name,void 0,{numeric:!0})).map(i=>({...i,href:n+encodeURIComponent(i.name)+\"?a=view\"}))}const ht=/\\.(srt|vtt|ass|ssa)$/i;function Dn(e){if(!/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(e))return\"\";try{const n=new Intl.DisplayNames([navigator.language||\"en\"],{type:\"language\"}).of(e);return n&&n.toLowerCase()!==e.toLowerCase()?n:\"\"}catch{return\"\"}}async function Wt(e){if(te.subtitles===!1||z.fallback)return[];const n=await Be(s=>ht.test(s.name));if(!n.length)return[];const t=e.name.replace(/\\.[^.]+$/,\"\").toLowerCase();let a=n.filter(s=>s.name.toLowerCase().startsWith(t)),i=!0;!a.length&&(await Be(\"video\")).length===1&&(a=n,i=!1);const o=(navigator.language||\"en\").slice(0,2).toLowerCase();return a.map(s=>{const l=i?s.name.slice(t.length).replace(ht,\"\").replace(/^[\\s._-]+/,\"\"):s.name.replace(ht,\"\"),p=l.split(/[\\s._-]+/).filter(Boolean),d=p.find(g=>Dn(g))||\"\",b=i?p.map(g=>Dn(g)||g).join(\" \"):l,f=me(s).toLowerCase()===\"ssa\"?\"ass\":me(s).toLowerCase();return{name:b||\"Default\",lang:d.toLowerCase(),type:f,url:wt(s.link)}}).sort((s,l)=>l.lang.startsWith(o)-s.lang.startsWith(o)||s.name.localeCompare(l.name))}function ua(e){const n=t=>{const[a,i,o]=t.trim().split(\":\");return a.padStart(2,\"0\")+\":\"+i+\":\"+o.padEnd(6,\"0\")};return`WEBVTT\n\n`+e.split(`\n`).filter(t=>/^Dialogue:/.test(t)).map(t=>{const a=t.slice(9).split(\",\");return{start:n(a[1]),end:n(a[2]),text:a.slice(9).join(\",\").replace(/\\{[^}]*\\}/g,\"\").replace(/\\\\N/gi,`\n`).replace(/\\\\h/g,\" \").trim()}}).filter(t=>t.text).sort((t,a)=>t.start<a.start?-1:1).map(t=>`${t.start} --> ${t.end}\n${t.text}\n`).join(`\n`)}const Gt=new Map;async function ma(e){return Gt.has(e.url)||Gt.set(e.url,fetch(e.url).then(n=>n.ok?n.text():Promise.reject(new Error(n.status))).then(n=>(n=n.replace(/^\\uFEFF/,\"\").replace(/\\r\\n?/g,`\n`),e.type===\"ass\"&&(n=ua(n)),e.type===\"srt\"&&(n=`WEBVTT\n\n`+n.replace(/(\\d\\d:\\d\\d:\\d\\d),(\\d{3})/g,\"$1.$2\")),URL.createObjectURL(new Blob([n],{type:\"text/vtt\"})))).catch(()=>null)),Gt.get(e.url)}async function Hn(e){const n=await Promise.all(e.map(ma));return e.map((t,a)=>({...t,vtt:n[a]})).filter(t=>t.vtt)}const et=(e,n,t)=>Promise.race([e.catch(()=>t),new Promise(a=>setTimeout(()=>a(t),n))]),gt=()=>location.pathname+(z.fallback?\"?id=\"+z.id:\"\"),Pn=()=>z.t||(te.remember_position===!1?0:Sn(M.group.files,gt())?.t||0);function Xt(e,n){if(te.remember_position===!1||!M)return;const t=gt(),a=Te(M.group.info,M.d);Xn(t,e,n,{n:a.title,s:a.sub,i:a.image||se(M.file)}),M.group.files.forEach(o=>{const s=o.href&&Y(o.href);s&&s!==t&&de(s)&&W.set(ue,s)});const i=M.groups[Ee()+1];if(!de(t)&&e>5&&M.group.info.ep&&i?.info.ep&&!de(Y(i.files[0].href))){const o=Te(i.info,M.d);W.set(ue,Y(Ze(i.files).href),{t:0,d:0,w:Date.now(),n:o.title,s:o.sub,i:o.image||se(i.files[0])},100)}}function Ve(e){let n=0;const t=()=>{const o=Pn();o&&o<e.duration-10&&(e.currentTime=o)};e.localName===\"movi-player\"||(e.readyState>=1?t():e.addEventListener(\"loadedmetadata\",t,{once:!0}));const a=()=>{n=Date.now(),e.duration&&Xt(e.currentTime,e.duration)};e.addEventListener(\"timeupdate\",()=>{!e.paused&&Date.now()-n>4e3&&a()}),e.addEventListener(\"pause\",a),e.addEventListener(\"ended\",()=>Xt(e.duration,e.duration));const i=()=>{document.visibilityState===\"hidden\"&&a()};document.addEventListener(\"visibilitychange\",i),pe(()=>document.removeEventListener(\"visibilitychange\",i))}function fa(e,n){const t=u(\".theater\"),a=u(\".stage\",t),i=document.createElement(\"div\");i.className=\"seek-note\",i.setAttribute(\"aria-hidden\",\"true\"),t.append(i);let o=0,s=0,l;const p=v=>{isFinite(e.duration)&&(e.currentTime=Math.min(Math.max(0,v),e.duration-.1))},d=v=>{(!o||Math.sign(o)!==Math.sign(v))&&(o=0,s=e.currentTime),o+=v,s=Math.min(Math.max(0,s+v),e.duration||0),p(s),i.textContent=`${o>0?\"+\":\"\\u2212\"}${Math.abs(o)} s`,i.className=\"seek-note show \"+(v>0?\"right\":\"left\"),clearTimeout(l),l=setTimeout(()=>{i.classList.remove(\"show\"),o=0},800),n()},b=v=>{if(v.ctrlKey||v.metaKey||v.altKey||v.shiftKey||t.querySelector(\".gp [data-i]\")||/INPUT|SELECT|TEXTAREA/.test(v.target.tagName)||v.target.closest?.(\"[role^=menu],[role=slider]\"))return;const $=v.key.toLowerCase(),w=$===\"arrowleft\"||$===\"j\"?()=>d(-10):$===\"arrowright\"||$===\"l\"?()=>d(10):/^\\d$/.test($)?()=>p(e.duration*$/10):$===\"home\"?()=>p(0):$===\"end\"?()=>p(e.duration):null;!w||!e.duration||(v.preventDefault(),v.stopImmediatePropagation(),w())};let f={t:0,side:0};const g=v=>{const $=v.changedTouches[0],w=a.getBoundingClientRect(),m=($.clientX-w.left)/w.width,E=m<.35?-1:m>.65?1:0,S=E&&E===f.side&&Date.now()-f.t<320&&($.clientY-w.top)/w.height<.82;f={t:Date.now(),side:E},S&&(v.cancelable&&v.preventDefault(),v.stopPropagation(),d(E*10))};return document.addEventListener(\"keydown\",b,!0),a.addEventListener(\"touchend\",g,{capture:!0,passive:!1}),pe(()=>{clearTimeout(l),document.removeEventListener(\"keydown\",b,!0)}),d}function tt(e){const n=u(\".theater\"),t=u(\".theater-top\"),{files:a}=M.group,i=d=>{history.replaceState(history.state,\"\",d.href+\"&play=1\"),$e={key:Y(d.href),file:d,t:Date.now()},Ke()},o=new Map,s=d=>{o.get(d)?.remove(),o.delete(d)},l=jn(e,{show(d,b,f){s(d),f===\"bottom-end\"&&b.classList.add(\"gp-float\"),n.appendChild(b),o.set(d,b)},hide:s},d=>i(Ze(M.groups[d].files))),p=fa(e,l.sayTime);if(a.length>1){const d=Ct(a),b=Object.assign(document.createElement(\"select\"),{className:\"theater-quality\",title:\"Quality\",innerHTML:a.map((f,g)=>`<option value=\"${g}\"${f.name===M.file.name?\" selected\":\"\"}>${c(d[g])}</option>`).join(\"\")});b.setAttribute(\"aria-label\",\"Quality\"),b.addEventListener(\"change\",()=>{const f=a[b.value];localStorage.setItem(Kt,ie(f).height),W.set(ue,gt()),e.currentTime>5&&W.set(ue,Y(f.href),{t:Math.floor(e.currentTime),d:Math.floor(e.duration),w:Date.now(),n:M.group.info.title},100),e.pause(),i(f)}),t.append(b)}if(M.groups.length>1){const d=Object.assign(document.createElement(\"button\"),{className:\"btn btn-ghost btn-icon\",type:\"button\",title:\"Episodes and videos (E)\",innerHTML:h(\"list\")});d.setAttribute(\"aria-label\",\"Episodes and videos\"),d.addEventListener(\"click\",l.toggleList),t.append(d)}return e.addEventListener(\"ended\",()=>{l.follow()&&i(Ze(M.groups[Ee()+1].files))}),p}async function ha(e,n,t,a){const i=x.poster||M.d?.backdrop||se(n,!0),o=/\\.m3u8$/i.test(n.name);let s=te.player||\"movi\";s===\"movi\"&&(o||!window.VideoDecoder)&&(s=\"artplayer\");const l=n.mimeType&&n.mimeType.startsWith(\"video/\")&&!/matroska|x-msvideo|x-ms-wmv/.test(n.mimeType)?n.mimeType:\"video/mp4\",p=()=>ae(\"https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js\");e.innerHTML='<div class=\"spinner\"></div>';const d=getComputedStyle(document.documentElement).getPropertyValue(\"--accent\").trim()||\"#2e90d1\",b=w=>{const m=w.play();m&&m.catch&&m.catch(()=>{})},f=await et(Wt(n),4e3,[]);if(a!==A)return;const g=(w,m=0)=>w.map((E,S)=>'<track kind=\"subtitles\" label=\"'+c(E.name)+'\" srclang=\"'+c(E.lang||\"und\")+'\" src=\"'+c(E.vtt)+'\"'+(S===m?\" default\":\"\")+\">\").join(\"\"),v=(w,m)=>'<video id=\"'+w+'\" class=\"video\" playsinline controls preload=\"metadata\"'+(i?' poster=\"'+c(i)+'\"':\"\")+'><source src=\"'+c(t)+'\" type=\"'+(o?\"application/x-mpegURL\":c(l))+'\">'+g(m)+\"</video>\";if(s===\"artplayer\"){e.innerHTML='<div id=\"art\" class=\"art-box\"></div>';try{await Promise.all([ae(\"https://cdn.jsdelivr.net/npm/artplayer@\"+(te.artplayer_version||\"5.4.0\")+\"/dist/artplayer.js\"),o?p():null])}catch{e.innerHTML=v(\"video\",[]);return}if(a!==A)return;const w=Object.assign(document.createElement(\"input\"),{type:\"file\",accept:\".srt,.vtt,.ass,.ssa\",hidden:!0});e.appendChild(w);const m=[[\"Small\",\"18px\"],[\"Medium\",\"24px\"],[\"Large\",\"32px\"],[\"Huge\",\"42px\"]],E=[];f.length&&E.push({name:\"subs\",width:260,html:\"Subtitle\",tooltip:f[0].name,icon:h(\"file\",\"sm\"),selector:[{html:\"Off\",off:!0},...f.map((P,k)=>({html:c(P.name),default:k===0,url:P.url,type:P.type}))],onSelect(P){return P.off?S.subtitle.show=!1:(S.subtitle.switch(P.url,{name:P.html,type:P.type}),S.subtitle.show=!0),P.html}}),E.push({html:\"Subtitle size\",tooltip:\"Medium\",icon:h(\"file\",\"sm\"),selector:m.map(([P,k])=>({html:P,default:P===\"Medium\",px:k})),onSelect(P){return S.subtitle.style({fontSize:P.px}),P.html}}),E.push({html:\"Load subtitle from device\",icon:h(\"download\",\"sm\"),onClick(){return w.click(),\"Choose\\u2026\"}});const S=new window.Artplayer({container:\"#art\",url:t,poster:i,title:n.name,theme:d,volume:.8,type:o?\"m3u8\":\"\",lang:(navigator.language||\"en\").toLowerCase(),setting:!0,settings:E,playbackRate:!0,aspectRatio:!0,flip:!0,subtitleOffset:!0,pip:!0,screenshot:!0,fullscreen:!0,fullscreenWeb:!1,miniProgressBar:!0,mutex:!0,hotkey:!0,fastForward:!0,lock:!0,gesture:!0,autoOrientation:!0,playsInline:!0,airplay:!0,backdrop:!0,autoSize:!1,autoMini:!1,moreVideoAttr:{preload:\"metadata\"},subtitle:f.length?{url:f[0].url,type:f[0].type,name:f[0].name,escape:!0,encoding:\"utf-8\",style:{fontSize:\"24px\",textShadow:\"0 1px 3px #000, 0 0 6px #000\"}}:{},customType:{m3u8(P,k,H){if(window.Hls&&window.Hls.isSupported()){H.hls&&H.hls.destroy();const I=new window.Hls;I.loadSource(k),I.attachMedia(P),H.hls=I,H.on(\"destroy\",()=>I.destroy())}else P.src=k}}});w.addEventListener(\"change\",()=>{const P=w.files[0];if(!P)return;const k=(P.name.match(ht)||[])[1]||\"srt\";S.subtitle.switch(URL.createObjectURL(P),{name:P.name,type:k.toLowerCase()===\"ssa\"?\"ass\":k.toLowerCase()}),S.subtitle.show=!0,S.notice.show=\"Subtitle: \"+P.name,w.value=\"\"}),S.on(\"ready\",()=>{Ve(S.video);const P=tt(S.video);[[\"back\",-10,\"Back 10 seconds\"],[\"forward\",10,\"Forward 10 seconds\"]].forEach(([k,H,I],C)=>S.controls.add({name:k,position:\"left\",index:11+C,html:`<span${H>0?' style=\"display:flex;transform:scaleX(-1)\"':' style=\"display:flex\"'}>${h(\"restart\")}</span>`,tooltip:I,click:()=>P(H)})),b(S)}),pe(()=>S.destroy(!1));return}const $=f.length&&s!==\"jwplayer\"?await et(Hn(f),5e3,[]):[];if(a===A)if(s===\"movi\"){const w=\"https://cdn.jsdelivr.net/npm/movi-player@\"+(te.movi_version||\"0.4.1\")+\"/dist/\";try{await ae(w+\"element.slim.global.js\")}catch{e.innerHTML=v(\"video\",$);return}if(a!==A)return;u(\".theater-top\")?.remove();const m=document.createElement(\"movi-player\"),E={class:\"art-box\",controls:\"\",playsinline:\"\",preload:\"auto\",wasmurl:w+\"movi.wasm\",fallback:\"native\",autoplay:\"\",showtitle:\"\",titlemode:\"both back\",theme:\"dark\",themecolor:d,subtitlepicker:\"\",thumb:\"\",fastseek:\"\",doubletap:\"true\",smoothwarning:\"\",persist:\"volume muted speed audiolang subtitlelang stablevolume ambient\",persistkey:\"gdi\"};for(const[j,F]of Object.entries(E))m.setAttribute(j,F);const S=(navigator.language||\"en\").slice(0,2).toLowerCase(),P=j=>le(j.link),k=()=>{const j=Te(M.group.info,M.d);m.setAttribute(\"title\",[j.title,j.sub].filter(Boolean).join(\" \\xB7 \"));const F=x.poster||M.d?.backdrop||se(M.file,!0);F?m.setAttribute(\"poster\",F):m.removeAttribute(\"poster\")},H=(j,F)=>{const{file:r,group:{files:L}}=M;k();const D=Pn();D?m.setAttribute(\"startat\",D):m.removeAttribute(\"startat\");const U=j.findIndex(N=>!N.lang||N.lang.startsWith(S)),_=Ct(L),B=L.length<2?\"\":L.map((N,T)=>{const O=(N.videoMediaMetadata?.durationMillis||0)/1e3||(M.d?.runtime||0)*60;return`<source src=\"${c(P(N))}\" data-label=\"${c(_[T])}\" data-height=\"${ie(N).height||1}\"${O&&N.size?` data-bandwidth=\"${Math.round(N.size*8/O)}\"`:\"\"}${N.name===r.name?\" data-default\":\"\"}>`}).join(\"\"),V='<span slot=\"spinner\" class=\"spinner\"></span>';if(!F){m.innerHTML=V+B+g(j,U),B||(m.src=P(r));return}m.innerHTML=V+B,m.source({video:{src:P(r)},subtitles:j.map(N=>({src:N.vtt,lang:N.lang||\"und\",label:N.name,format:\"vtt\"}))}),U>=0&&m.addEventListener(\"loadeddata\",()=>m.selectSubtitleLang(j[U].lang||\"und\"),{once:!0})};H($),Ve(m),e.replaceChildren(m),m.addEventListener(\"back\",j=>{j.preventDefault(),qt()}),pe(()=>{m.pause(),m.remove()}),m.setShortcut(\"loop\",\"o\"),m.setShortcut(\"seekback\",[\"arrowleft\",\"j\"]),m.setShortcut(\"seekforward\",[\"arrowright\",\"l\"]);const I=jn(m,{show:(j,F,r,L=!0)=>m.showOverlay({id:j,content:F,placement:r,interactive:L}),hide:j=>m.hideOverlay(j),chapters:()=>m.player?.getChapters?.()||[]},j=>m.playItem(j)),{groups:C}=M;C.length>1&&m.addControl({id:\"episodes\",label:M.all?\"Playing all\":M.group.info.ep?\"Episodes\":\"In this folder\",icon:h(\"list\"),placement:[\"bar\",\"menu\"],before:[\"settings\",\"fullscreen\"],shortcutHint:\"E\",onSelect:I.toggleList}),m.addControl({id:\"copy-time\",label:\"Copy link at this time\",icon:h(\"link\"),placement:[\"menu\"],onSelect:()=>{je(location.origin+Ue()+\"&play=1&t=\"+Math.floor(m.currentTime)),m.showOsd(\"Link copied\")}});let R;const X=[[\"off\",\"Off\"],[\"15\",\"15 minutes\"],[\"30\",\"30 minutes\"],[\"45\",\"45 minutes\"],[\"60\",\"1 hour\"],[\"end\",\"End of this video\"]];let y=!1;if(m.addControl({id:\"sleep\",label:\"Sleep timer\",icon:h(\"moon\"),placement:[\"menu\"],value:\"off\",items:X.map(([j,F])=>({id:j,label:F})),onPick(j){clearTimeout(R),y=j===\"end\",m.updateControl(\"sleep\",{value:j}),+j&&(R=setTimeout(()=>{m.pause(),m.updateControl(\"sleep\",{value:\"off\"}),m.showOsd(\"Sleep timer: paused\")},j*6e4)),m.showOsd(j===\"off\"?\"Sleep timer off\":\"Sleep timer: \"+X.find(F=>F[0]===j)[1])}}),pe(()=>clearTimeout(R)),m.addEventListener(\"qualitychange\",()=>{const j=m.currentSrc||m.src,F=M?.group.files.find(r=>P(r)===j);!F||F===M.file||(M.file=F,M.group.files.length>1&&localStorage.setItem(Kt,ie(F).height))}),Ne(M.group.info,M.group.info.season).then(()=>{a===A&&M&&k()}),C.length<2)return;const K=Ee();(M.all||M.group.info.ep)&&m.setAttribute(\"autoadvance\",\"4\"),m.playlist=C.map(j=>({title:[j.info.title,j.info.label].filter(Boolean).join(\" \\xB7 \"),poster:se(j.files[0])||void 0})),m.playlistIndex=K,m.addEventListener(\"itemchange\",async j=>{j.preventDefault();const F=C[j.detail.index];if(!F||F===M.group)return;if(y&&m.ended){y=!1,m.updateControl(\"sleep\",{value:\"off\"}),m.playlistIndex=Ee();return}m.ended||Xt(m.currentTime,m.duration),m.pause(),I.reset();const r=Ze(F.files);history.replaceState(history.state,\"\",r.href+\"&play=1\"),z=st(),M={...M,file:r,group:F,d:Le(F.info,F.info.season)},$e={key:location.pathname,file:r,t:Date.now()},he(r.name);const[L,D]=await Promise.all([et(Wt(r).then(Hn),5e3,[]),et(Ne(F.info,F.info.season),1500,null)]);a!==A||M.group!==F||(M.d=D,H(L,!0),m.playlistIndex=j.detail.index,b(m))})}else s===\"videojs\"?(e.innerHTML='<video id=\"vjs\" class=\"video-js vjs-big-play-centered\" controls preload=\"metadata\"'+(i?' poster=\"'+c(i)+'\"':\"\")+'><source src=\"'+c(t)+'\" type=\"'+(o?\"application/x-mpegURL\":c(l))+'\">'+g($)+\"</video>\",$t(\"https://vjs.zencdn.net/\"+te.videojs_version+\"/video-js.css\"),ae(\"https://vjs.zencdn.net/\"+te.videojs_version+\"/video.min.js\").then(()=>{const w=window.videojs(\"vjs\",{playbackRates:[.5,.75,1,1.25,1.5,2],controlBar:{pictureInPictureToggle:!0,skipButtons:{backward:10,forward:10}}});pe(()=>w.dispose()),w.ready(()=>{const m=w.tech(!0).el();Ve(m),tt(m),b(m)})})):s===\"dplayer\"?(e.innerHTML='<div id=\"dplayer\"></div>',$t(\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.css\"),(o?p():Promise.resolve()).then(()=>ae(\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.js\")).then(()=>{const w=new window.DPlayer({container:u(\"#dplayer\"),screenshot:!0,hotkey:!0,playbackSpeed:[.5,.75,1,1.25,1.5,2],theme:d,video:{url:t,pic:i,type:o?\"hls\":\"auto\"},subtitle:$[0]?{url:$[0].vtt,type:\"webvtt\",fontSize:\"24px\"}:void 0});pe(()=>w.destroy()),Ve(w.video),tt(w.video),b(w)})):s===\"jwplayer\"?(e.innerHTML='<div id=\"jw\"></div>',ae(\"https://ssl.p.jwpcdn.com/player/v/\"+te.jwplayer_version+\"/jwplayer.js\").then(()=>window.jwplayer(\"jw\").setup({file:t,type:o?\"hls\":\"mp4\",image:i,width:\"100%\",height:\"100%\",autostart:!0,title:n.name,playbackRateControls:!0,tracks:f.filter(w=>w.type!==\"ass\").map((w,m)=>({file:w.url,label:w.name,kind:\"captions\",default:m===0}))}))):s===\"native\"?(e.innerHTML=v(\"video\",$),Ve(u(\"#video\")),tt(u(\"#video\")),b(u(\"#video\"))):(e.innerHTML=v(\"plyr\",$),Ve(u(\"#plyr\")),tt(u(\"#plyr\")),b(u(\"#plyr\")),$t(\"https://cdn.plyr.io/\"+te.plyr_io_version+\"/plyr.css\"),ae(\"https://cdn.plyr.io/\"+te.plyr_io_version+\"/plyr.polyfilled.js\").then(()=>{a===A&&pe((w=>()=>w.destroy())(new window.Plyr(\"#plyr\",{keyboard:{focused:!0,global:!0},settings:[\"captions\",\"quality\",\"speed\",\"loop\"],controls:[\"play-large\",\"rewind\",\"play\",\"fast-forward\",\"progress\",\"current-time\",\"duration\",\"mute\",\"volume\",\"captions\",\"settings\",\"pip\",\"airplay\",\"fullscreen\"],captions:{active:$.length>0,update:!0,language:\"auto\"},speed:{selected:1,options:[.5,.75,1,1.25,1.5,2]}})))}).catch(()=>{}))}async function ga(e,n,t,a){const i=x.audioposter?`<img src=\"${c(x.audioposter)}\" alt=\"\">`:h(\"audio\"),o=(y,K,j,F=\"\")=>`<button class=\"btn btn-ghost btn-icon ${F}\" type=\"button\" id=\"${y}\" title=\"${j}\" aria-label=\"${j}\">${h(K)}</button>`;e.innerHTML=`<div class=\"audio\">\n  <div class=\"audio-cover\">${i}</div>\n  <div class=\"audio-main\">\n    <div class=\"audio-name\" id=\"audio-name\"></div>\n    <input class=\"range\" id=\"audio-seek\" type=\"range\" min=\"0\" max=\"1000\" value=\"0\" step=\"1\" aria-label=\"Position\">\n    <div class=\"audio-time\"><span id=\"audio-now\">0:00</span><span id=\"audio-len\">0:00</span></div>\n    <div class=\"audio-btns\">\n      <span class=\"audio-keys\">${o(\"audio-prev\",\"prev\",\"Previous\")}${o(\"audio-back\",\"restart\",\"Back 10 seconds\")}${o(\"audio-play\",\"play\",\"Play\",\"big\")}${o(\"audio-fwd\",\"restart\",\"Forward 10 seconds\",\"flip\")}${o(\"audio-next\",\"next\",\"Next\")}</span>\n      <span class=\"audio-more\"><select id=\"audio-speed\" class=\"pill\" aria-label=\"Speed\" title=\"Speed\">${[.5,.75,1,1.25,1.5,2].map(y=>`<option value=\"${y}\"${y===1?\" selected\":\"\"}>${y}\\xD7</option>`).join(\"\")}</select>${h(\"volume\")}<input class=\"range\" id=\"audio-vol\" type=\"range\" min=\"0\" max=\"1\" step=\"0.02\" value=\"1\" aria-label=\"Volume\"></span>\n    </div>\n    <p class=\"film-note\" id=\"audio-error\" hidden>This browser can't play this file. Download it to listen.</p>\n    <audio id=\"audio\" preload=\"metadata\" src=\"${c(t)}\"></audio>\n  </div>\n</div><ol class=\"playlist\" id=\"playlist\" hidden></ol>`;const s=u(\"#audio\"),l=u(\"#audio-seek\"),p=u(\"#audio-vol\"),d=y=>y.name.replace(/\\.[^.]+$/,\"\");let b=[n],f=0,g=!1;const v=y=>y.style.setProperty(\"--fill\",(y.value-y.min)/(y.max-y.min)*100+\"%\"),$=()=>{u(\"#audio-name\").textContent=d(b[f]),u(\"#audio-prev\").disabled=!b[f-1],u(\"#audio-next\").disabled=!b[f+1],\"mediaSession\"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:d(b[f]),album:Qe().pop()||\"\"}))},w=()=>{u(\"#playlist\").innerHTML=b.map((y,K)=>`<li><button type=\"button\" data-i=\"${K}\"${K===f?' aria-current=\"true\"':\"\"}>${h(K===f?\"play\":\"audio\",\"sm\")}<span>${c(d(y))}</span><span class=\"muted\">${c(ne(y.size))}</span></button></li>`).join(\"\")},m=y=>{b[y]&&(f=y,s.src=le(b[y].link),s.playbackRate=+u(\"#audio-speed\").value,u(\"#audio-error\").hidden=!0,history.replaceState(history.state,\"\",b[y].href),he(b[y].name),u(\".viewer-head\").innerHTML=_n(b[y]),u(\".crumbs\").outerHTML=Ft(),s.play().catch(()=>{}),$(),w())},E=()=>s.paused?s.play().catch(()=>{}):s.pause(),S=y=>{s.currentTime=Math.min(Math.max(0,s.currentTime+y),s.duration||0)},P=()=>{const y=s.currentTime,K=isFinite(s.duration)?s.duration:0;g||(l.value=K?y/K*1e3:0,v(l),u(\"#audio-now\").textContent=we(y)),u(\"#audio-len\").textContent=we(K),l.setAttribute(\"aria-valuetext\",`${we(y)} of ${we(K)}`)},k=()=>{const y=u(\"#audio-play\");y.innerHTML=h(s.paused?\"play\":\"pause\"),y.title=s.paused?\"Play\":\"Pause\",y.setAttribute(\"aria-label\",y.title)};[\"timeupdate\",\"loadedmetadata\",\"durationchange\"].forEach(y=>s.addEventListener(y,()=>{s.isConnected&&P()})),[\"play\",\"pause\"].forEach(y=>s.addEventListener(y,()=>{s.isConnected&&k()})),s.addEventListener(\"ended\",()=>m(f+1)),s.addEventListener(\"error\",()=>{s.isConnected&&s.getAttribute(\"src\")&&(u(\"#audio-error\").hidden=!1)}),l.addEventListener(\"input\",()=>{g=!0,v(l),u(\"#audio-now\").textContent=we(l.value/1e3*(s.duration||0))}),l.addEventListener(\"change\",()=>{g=!1,s.duration&&(s.currentTime=l.value/1e3*s.duration)}),p.value=localStorage.getItem(\"gdi-volume\")??1,s.volume=p.value,v(p),v(l),p.addEventListener(\"input\",()=>{s.volume=p.value,v(p),localStorage.setItem(\"gdi-volume\",p.value)}),u(\"#audio-speed\").addEventListener(\"change\",y=>{s.playbackRate=+y.target.value}),u(\"#audio-play\").addEventListener(\"click\",E),u(\"#audio-prev\").addEventListener(\"click\",()=>m(f-1)),u(\"#audio-next\").addEventListener(\"click\",()=>m(f+1)),u(\"#audio-back\").addEventListener(\"click\",()=>S(-10)),u(\"#audio-fwd\").addEventListener(\"click\",()=>S(10));const H=y=>{if(/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName)||y.ctrlKey||y.metaKey||y.altKey)return;const K={\" \":E,k:E,ArrowLeft:()=>S(-10),ArrowRight:()=>S(10)}[y.key];K&&(y.preventDefault(),K())};document.addEventListener(\"keydown\",H);const I={play:E,pause:E,previoustrack:()=>m(f-1),nexttrack:()=>m(f+1),seekbackward:()=>S(-10),seekforward:()=>S(10)},C=y=>{if(\"mediaSession\"in navigator)for(const[K,j]of Object.entries(I))try{navigator.mediaSession.setActionHandler(K,y?j:null)}catch{}};C(!0),pe(()=>{document.removeEventListener(\"keydown\",H),C(!1),s.pause(),s.removeAttribute(\"src\")}),$();const R=Mn(\"audio\");R&&Me.start&&(Me.start=!1,s.play().catch(()=>{}));const X=R||await Be(\"audio\").catch(()=>[]);a!==A||X.length<2||(b=X,f=Math.max(0,b.findIndex(y=>R?Y(y.href)===Y(location.pathname+location.search):y.name===n.name)),$(),w(),u(\"#playlist\").hidden=!1,u(\"#playlist\").addEventListener(\"click\",y=>{const K=y.target.closest(\"[data-i]\");K&&m(+K.dataset.i)}))}async function ba(e,n,t,a){e.classList.add(\"media\"),e.innerHTML=`<figure class=\"image-view\">\n  <button class=\"nav-btn prev\" hidden title=\"Previous (\\u2190)\">${h(\"left\")}</button>\n  <img id=\"img\" src=\"${c(t)}&inline=true\" alt=\"${c(n.name)}\">\n  <button class=\"nav-btn next\" hidden title=\"Next (\\u2192)\">${h(\"right\")}</button>\n</figure>`,u(\"#img\").addEventListener(\"click\",d=>d.target.classList.toggle(\"zoom\"));let i=[];try{i=await Be(\"image\")}catch{return}if(a!==A||i.length<2)return;const o=i.findIndex(d=>d.name===n.name),s=i[o-1],l=i[o+1];if(s){const d=u(\".nav-btn.prev\");d.hidden=!1,d.onclick=()=>ee(s.href,!0)}if(l){const d=u(\".nav-btn.next\");d.hidden=!1,d.onclick=()=>ee(l.href,!0)}const p=d=>{if(a!==A)return document.removeEventListener(\"keydown\",p);/INPUT|TEXTAREA/.test(document.activeElement?.tagName)||(d.key===\"ArrowLeft\"&&s&&ee(s.href,!0),d.key===\"ArrowRight\"&&l&&ee(l.href,!0))};document.addEventListener(\"keydown\",p),[s,l].forEach(d=>{d&&(new Image().src=le(d.link)+\"&inline=true\")})}function va(e,n,t){e.classList.add(\"media\"),e.innerHTML=`<iframe class=\"pdf\" src=\"${c(t)}&inline=true\" title=\"${c(n.name)}\"></iframe>`}async function ya(e,n,t,a){if((+n.size||0)>2*1024*1024){e.innerHTML=xe(\"code\",\"File too large to preview\",\"Files over 2 MB must be downloaded.\");return}e.innerHTML='<div class=\"spinner\"></div>';try{const o=await fetch(wt(n.link));if(!o.ok)throw new Error(\"Could not load the file (\"+o.status+\")\");const s=await o.text();if(a!==A)return;const l=me(n);if(l===\"md\"||l===\"markdown\")e.innerHTML='<div class=\"markdown\" id=\"md\"></div>',await hn(u(\"#md\"),s);else{const p=s.replace(/\\r\\n?/g,`\n`).replace(/\\n$/,\"\").split(`\n`);e.innerHTML=`<pre class=\"code\"><code>${p.map(d=>`<span class=\"ln\">${c(d)||\" \"}</span>`).join(\"\")}</code></pre>`}}catch(o){a===A&&(e.innerHTML=Oe(o))}}const nt={entries:[],mount(){const e=document.createElement(\"details\");e.className=\"debug\",e.innerHTML=`<summary>${h(\"bug\",\"sm\")}Debug <span class=\"badge\" id=\"dbg-n\">0</span></summary><div id=\"dbg-log\"></div>`,document.body.appendChild(e);const n=window.fetch.bind(window);window.fetch=async(t,a)=>{const i=typeof t==\"string\"?t:t.url,o=performance.now();try{const s=await n(t,a);return nt.add(s.ok?\"ok\":\"err\",`${a?.method||\"GET\"} ${i} \\u2192 ${s.status} (${Math.round(performance.now()-o)} ms)`),s}catch(s){throw nt.add(\"err\",`${i} failed: ${s.message}`),s}},window.addEventListener(\"error\",t=>nt.add(\"err\",t.message)),window.addEventListener(\"unhandledrejection\",t=>nt.add(\"err\",String(t.reason)))},add(e,n){this.entries.push(`<div class=\"dbg ${e}\"><time>${new Date().toLocaleTimeString()}</time>${c(n)}</div>`);const t=u(\"#dbg-log\");t&&(t.innerHTML=this.entries.slice(-200).join(\"\"),t.scrollTop=t.scrollHeight);const a=u(\"#dbg-n\");a&&(a.textContent=this.entries.length)}},wa=document.getElementById(\"app\"),Yt=[];function pe(e){Yt.push(e)}function Ke(){for(A++;Yt.length;)try{Yt.pop()()}catch{}z=st(),(z.page!==\"file\"||Me?.kind===\"video\"&&!z.play)&&(Me=null),ut=[],zt.disconnect(),cn.disconnect(),ct(),ve(!1),Fn();const e={home:fn,list:Jn,search:Zn,file:ta};try{(e[z.page]||fn)()}catch(n){be().innerHTML=Oe(n)}}function In(){Nn(),Ke()}document.readyState===\"loading\"?document.addEventListener(\"DOMContentLoaded\",In):In()})();\n","css":":root{--accent: #2e90d1;--radius: 14px;--radius-sm: 10px;--font: ui-sans-serif, system-ui, -apple-system, \"Segoe UI Variable Text\", \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif;--mono: ui-monospace, SFMono-Regular, Menlo, Consolas, \"Liberation Mono\", monospace;--ease: cubic-bezier(.2, .8, .2, 1);--bg: #fbfbfc;--surface: #ffffff;--surface-2: #f2f3f5;--surface-hover: #f5f6f7;--border: #e8e9ec;--text: #1d1f23;--muted: #6b6f77;--shadow: 0 1px 2px rgba(20, 22, 26, .04);--shadow-lg: 0 12px 32px rgba(20, 22, 26, .12);--topbar: rgba(251, 251, 252, .82);--accent-soft: color-mix(in srgb, var(--accent) 11%, transparent);--accent-text: color-mix(in srgb, var(--accent) 72%, #000);color-scheme:light}:root[data-theme=dark]{--bg: #1b1c1f;--surface: #232528;--surface-2: #2b2d31;--surface-hover: #27292d;--border: #34373c;--text: #eeeff1;--muted: #a3a7ae;--shadow: 0 1px 2px rgba(0, 0, 0, .16);--shadow-lg: 0 14px 36px rgba(0, 0, 0, .34);--topbar: rgba(27, 28, 31, .82);--accent-soft: color-mix(in srgb, var(--accent) 20%, transparent);--accent-text: color-mix(in srgb, var(--accent) 62%, #fff);color-scheme:dark}*,*:before,*:after{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;min-height:100vh;display:flex;flex-direction:column;font:14px/1.5 var(--font);color:var(--text);background:var(--bg);-webkit-font-smoothing:antialiased}#app{display:contents}a{color:inherit;text-decoration:none}button,input,select{font:inherit;color:inherit}h1,h2,h3{margin:0;letter-spacing:-.01em}[hidden]{display:none!important}.muted{color:var(--muted)}.container{width:100%;max-width:1360px;margin:0 auto;padding:0 24px}main.container{flex:1;padding-top:24px;padding-bottom:40px}::selection{background:var(--accent-soft)}.i{width:18px;height:18px;flex:none}.i.sm{width:15px;height:15px}[class*=t-].i,.tile-media{color:var(--muted)}.i.t-folder{color:var(--accent)}.t-folder path{fill:color-mix(in srgb,var(--accent) 16%,transparent)}.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--text);font-weight:500;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s,transform .1s,box-shadow .15s}.btn:hover{background:var(--surface-hover)}.btn:active{transform:translateY(1px)}:is(a,button,input,select,summary):focus-visible{outline:2px solid var(--accent);outline-offset:2px}.btn:disabled{opacity:.6;cursor:progress}.btn-primary{background:var(--text);border-color:transparent;color:var(--bg)}.btn-primary:hover{background:color-mix(in srgb,var(--text) 86%,var(--bg))}.btn-ghost{background:transparent;border-color:transparent}.btn-ghost:hover{background:var(--surface-2)}.btn-ghost.active{background:color-mix(in srgb,var(--text) 13%,var(--surface));color:var(--text)}.btn-icon{width:36px;padding:0}.btn-sm{height:32px;padding:0 10px;font-size:13px}.btn-sm.btn-icon{width:32px}.btn-block{width:100%}.input,.field input{width:100%;height:40px;padding:0 12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);outline:none;transition:border-color .15s,box-shadow .15s}.input:focus,.field input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}.check{width:16px;height:16px;margin:0;accent-color:var(--accent);cursor:pointer}kbd{font:500 11px var(--mono);padding:2px 6px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);color:var(--muted)}.topbar{position:relative;z-index:30;background:var(--topbar);transition:background .2s;backdrop-filter:saturate(180%) blur(14px);-webkit-backdrop-filter:saturate(180%) blur(14px)}body.fixed-header .topbar{position:sticky;top:0}.topbar-inner{max-width:1360px;margin:0 auto;height:64px;padding:0 24px;display:flex;align-items:center;gap:12px}.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15.5px;min-width:0;flex:none}.brand-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}.brand-mark{width:30px;height:30px;border-radius:9px;flex:none;background:var(--accent);position:relative}.brand-mark:after{content:\"\";position:absolute;inset:8px 7px;border-radius:3px;background:#fffffff2;clip-path:polygon(0 0,40% 0,52% 18%,100% 18%,100% 100%,0 100%)}.search{flex:1;max-width:520px;margin-left:auto;position:relative;display:flex;align-items:center;height:40px;padding:0 10px 0 12px;gap:8px;border:1px solid transparent;border-radius:12px;background:var(--surface-2);transition:border-color .15s,box-shadow .15s,background .15s}.search:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft);background:var(--surface)}.search>.i{color:var(--muted)}.search input{flex:1;min-width:0;border:0;outline:0!important;background:transparent;height:100%}.search input::-webkit-search-cancel-button{display:none}.search:focus-within kbd{display:none}.top-actions{display:flex;align-items:center;gap:4px}.drive-btn{max-width:240px}.drive-name{overflow:hidden;text-overflow:ellipsis}.progress{position:absolute;left:0;bottom:-1px;height:2px;width:0;background:var(--accent);opacity:0;transition:opacity .3s}.progress.on{opacity:1;width:100%;animation:progress 1.2s var(--ease) infinite}@keyframes progress{0%{transform:scaleX(0);transform-origin:left}50%{transform:scaleX(1);transform-origin:left}51%{transform-origin:right}to{transform:scaleX(0);transform-origin:right}}.menu{position:relative}.menu-pop{visibility:hidden;position:absolute;top:calc(100% + 6px);left:0;min-width:220px;max-height:60vh;overflow:auto;padding:6px;border:1px solid var(--border);border-radius:12px;background:var(--surface);box-shadow:var(--shadow-lg);opacity:0;transform:translateY(-4px) scale(.98);pointer-events:none;transition:opacity .15s,transform .15s var(--ease),visibility .15s;z-index:40}.menu-pop.up{top:auto;bottom:calc(100% + 12px)}.menu-pop.right{left:auto;right:0}.menu.open .menu-pop{visibility:visible;opacity:1;transform:none;pointer-events:auto}.menu-item{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:0;border-radius:8px;background:none;text-align:left;white-space:nowrap;cursor:pointer}.menu-item .i{color:var(--muted)}.menu-item small{margin-left:auto;padding-left:16px;color:var(--muted);font-size:12px}.menu-sep{margin:6px 4px;border:0;border-top:1px solid var(--border)}.menu-item:hover{background:var(--surface-2)}.menu-item.active{background:var(--accent-soft);color:var(--accent-text)}.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow)}.crumbs{display:flex;align-items:center;flex-wrap:wrap;gap:2px;margin-bottom:14px;font-size:13.5px}.crumb{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:8px;color:var(--muted);max-width:260px}.crumb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}a.crumb:hover{background:var(--surface-2);color:var(--text)}.crumb.current{color:var(--text);font-weight:600}.crumbs .sep{width:14px;height:14px;color:var(--muted);opacity:.6}.hero{padding:40px 0 26px}.hero h1{font-size:clamp(26px,3.4vw,34px);font-weight:650;letter-spacing:-.022em}.hero p{margin:6px 0 0}.drive-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.drive-card{display:flex;align-items:center;gap:14px;padding:18px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow);transition:transform .18s var(--ease),border-color .18s,box-shadow .18s}.drive-card:hover{background:var(--surface-hover)}.drive-card-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:var(--accent-soft);color:var(--accent-text)}.drive-card-icon .i{width:22px;height:22px}.drive-card-name{flex:1;font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.drive-card .chev{color:var(--muted);transition:transform .18s}.drive-card:hover .chev{transform:translate(3px);color:var(--accent)}.page-head{margin:6px 0 16px}.page-head h1{font-size:22px;font-weight:700}.folder-acts{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}.folder-acts[hidden]{display:none}.folder-acts .toggle.on{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-text)}.toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}.toolbar-right{display:flex;align-items:center;gap:8px}.filter{display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;flex:1;max-width:320px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.filter:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}.filter .i{color:var(--muted)}.filter input{border:0;outline:0!important;background:transparent;flex:1;min-width:0}.count{font-size:13px;white-space:nowrap}.select{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 4px 0 10px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--muted)}.select select{border:0;background:transparent;outline:0;height:100%;color:var(--text);cursor:pointer;padding-right:4px}.select select option{background:var(--surface)}.segmented{display:inline-flex;padding:2px;gap:2px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.segmented .btn{height:30px;width:32px;border-radius:7px}.listing:not(.list) .list-head{display:none}.list-head button{display:inline-flex;align-items:center;gap:4px;padding:6px 0;border:0;background:none;color:inherit;cursor:pointer}.list-head button:hover,.list-head button.on{color:var(--text)}.list-head button .i{opacity:0;transition:transform .15s}.list-head button.on .i{opacity:1}.list-head button.on.up .i{transform:rotate(180deg)}.list-head .col-size{justify-content:flex-end}.list-head,.row{display:grid;grid-template-columns:22px minmax(0,1fr) 90px 110px 76px;align-items:center;gap:12px 18px;padding:0 12px}.list-head{height:38px;font-size:12.5px;color:var(--muted);border-bottom:1px solid var(--border)}.row{min-height:58px;border-bottom:1px solid color-mix(in srgb,var(--border) 65%,transparent);transition:background .12s;content-visibility:auto;contain-intrinsic-size:auto 58px}.row:hover{background:var(--surface-hover)}.row.selected{background:var(--accent-soft)}.row-name{display:flex;align-items:center;gap:12px;min-width:0;padding:11px 0;font-weight:500}.row-name span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row-icon{position:relative;display:grid;place-items:center;width:52px;height:34px;flex:none;border-radius:6px;overflow:hidden}.row-icon.pic{background:var(--surface-2)}.row-icon .i{width:20px;height:20px}.row-icon img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.col-size,.col-date{font-size:13px;white-space:nowrap}.col-size{text-align:right}.row-acts{display:flex;justify-content:flex-end;gap:2px;opacity:0;transition:opacity .12s}.row:hover .row-acts,.row:focus-within .row-acts{opacity:1}.act{width:32px;height:32px;color:var(--muted)}.act:hover{color:var(--text)}.listing.grid #items,.folder-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:22px 18px;padding-top:4px}.folder-grid{margin-bottom:28px}.posters{display:grid;grid-template-columns:repeat(auto-fill,minmax(156px,1fr));gap:26px 20px;padding-top:4px}.other-files{margin:36px 0 8px;font-size:16px;font-weight:600}.tile{position:relative;display:flex;flex-direction:column;min-width:0;padding:0;border:0;background:none;text-align:left}.item.tile,.posters .tile{content-visibility:auto;contain-intrinsic-size:auto 250px}.posters .tile,.item.tile{overflow:visible}.tile.poster .tile-media{aspect-ratio:2 / 3}.tile.wide .tile-media{aspect-ratio:16 / 9}.tile-tag{position:absolute;top:8px;left:8px;padding:2px 7px;border-radius:6px;background:#141518bd;color:#fff;font-size:11.5px;font-weight:600}.tile-seen{position:absolute;top:8px;right:8px;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff}.tile-seen .i,.tile-media .tile-seen .i{width:13px;height:13px;stroke-width:3;opacity:1}.tile-x{position:absolute;top:8px;right:8px;display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;background:#141518bd;color:#fff;cursor:pointer;opacity:0;transition:opacity .15s}.tile-x .i{width:15px;height:15px}.tile:hover .tile-x,.tile-x:focus-visible{opacity:1}.bar{position:absolute;left:0;right:0;bottom:0;height:4px;background:#ffffff4d;overflow:hidden}.bar i{display:block;height:100%;background:var(--accent)}.rating{display:inline-flex;align-items:center;gap:4px;margin-left:8px}.rating .i,.imdb .i{width:13px;height:13px;fill:#e8a917;stroke:none}.tile-media{position:relative;display:grid;place-items:center;aspect-ratio:16 / 10;border-radius:12px;background:var(--surface-2);overflow:hidden;transition:filter .18s}.tile.selected .tile-media{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--accent)}.tile-media>.i{width:34px;height:34px;opacity:.8}.tile-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:filter .2s;animation:appear .3s}@keyframes appear{0%{opacity:0}}.tile:hover .tile-media img{filter:brightness(.82)}.tile-play{position:absolute;display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:#141518b8;color:#fff;opacity:0;transition:opacity .18s}.tile:hover .tile-play,.tile:focus-within .tile-play{opacity:1}.tile-play .i{width:17px;height:17px;fill:#fff;margin-left:2px}.tile-body{display:grid;grid-template-columns:minmax(0,1fr);gap:2px;padding:9px 2px 0}.tile.poster .tile-name,.tile.wide .tile-name{-webkit-line-clamp:1}.tile-name{font-weight:500;font-size:13.5px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}.tile.folder{flex-direction:row;align-items:center;background:var(--surface);border:1px solid var(--border);border-radius:12px}.tile.folder:hover{background:var(--surface-hover)}.tile.folder{align-self:start}.tile.folder+.tile:not(.folder){grid-column-start:1}.tile.folder .tile-media{aspect-ratio:auto;width:40px;height:40px;margin:11px 0 11px 12px;border-radius:10px;background:transparent;flex:none}.tile.folder .tile-media>.i{width:24px;height:24px;opacity:1}.tile.folder .tile-body{flex:1;min-width:0;padding:10px 12px 10px 8px}.tile-meta{font-size:12px;color:var(--muted);min-height:18px}.tile-acts{position:absolute;top:8px;right:8px;display:flex;gap:4px;opacity:0;transition:opacity .15s}.tile:hover .tile-acts,.tile:focus-within .tile-acts{opacity:1}.tile-acts .act{background:var(--surface);box-shadow:var(--shadow);color:var(--text)}.tile .check{position:absolute;top:10px;left:10px;z-index:2;width:18px;height:18px;opacity:0;transition:opacity .15s}.tile:hover .check,.tile .check:checked,.tile .check:focus-visible,.selecting .tile .check{opacity:1}.tile.folder .check{top:50%;left:auto;right:14px;translate:0 -50%}.tile.folder:has(.check) .tile-body{padding-right:40px}.tile.folder.selected{border-color:var(--accent);background:var(--accent-soft)}.tile.folder.selected .tile-media{box-shadow:none}.item.tile.selected:not(.folder) .tile-media{box-shadow:none}.item.tile.selected:not(.folder) .tile-media:after{content:\"\";position:absolute;inset:0;border:3px solid var(--accent);border-radius:inherit}.empty{display:flex;flex-direction:column;align-items:center;text-align:center;padding:56px 20px;gap:8px;color:var(--muted);grid-column:1 / -1}.empty .i{width:40px;height:40px;opacity:.6;margin-bottom:6px}.empty h3{color:var(--text);font-size:16px}.empty p{margin:0 0 8px;max-width:420px}.skeleton{display:contents}.sk-row{display:grid;grid-template-columns:22px 1fr 100px 130px;gap:12px;align-items:center;height:56px;padding:0 12px}.sk-row span{height:12px;border-radius:6px;background:linear-gradient(90deg,var(--surface-2),var(--surface-hover),var(--surface-2));background-size:200% 100%;animation:shimmer 1.2s linear infinite}.sk-row span:first-child{width:20px;height:20px}.listing.grid .sk-row{display:block;height:auto;aspect-ratio:16 / 10;border-radius:12px;padding:0;overflow:hidden}.listing.grid .sk-row span{display:block;height:100%;width:100%;border-radius:0}.listing.grid .sk-row span+span{display:none}.listing.poster .skeleton{display:grid;grid-template-columns:repeat(auto-fill,minmax(156px,1fr));gap:26px 20px;margin-top:26px}.listing.poster .sk-row{display:block;height:auto;aspect-ratio:2 / 3;border-radius:12px;padding:0;overflow:hidden}.listing.poster .sk-row span{display:block;height:100%;width:100%;border-radius:0}.listing.poster .sk-row span+span{display:none}@keyframes shimmer{to{background-position:-200% 0}}.spinner{width:28px;height:28px;margin:48px auto;border-radius:50%;border:3px solid var(--border);border-top-color:var(--accent);animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}.password-form{display:flex;flex-direction:column;align-items:center;gap:12px;padding:48px 20px;max-width:340px;margin:0 auto;text-align:center}.password-form>.i{width:34px;height:34px;color:var(--accent)}.alert{padding:10px 12px;border-radius:var(--radius-sm);font-size:13.5px}.alert-error{background:color-mix(in srgb,#ef4444 12%,transparent);color:#ef4444;border:1px solid color-mix(in srgb,#ef4444 30%,transparent)}.markdown{padding:22px 26px;margin:0 0 14px;line-height:1.7;overflow-wrap:anywhere}#readme-md{margin:14px 0 0}.markdown>:first-child{margin-top:0}.markdown>:last-child{margin-bottom:0}.markdown h1,.markdown h2,.markdown h3{margin:1.2em 0 .5em}.markdown a{color:var(--accent-text);text-decoration:underline;text-underline-offset:2px}.markdown img{max-width:100%;border-radius:8px}.markdown code{font-family:var(--mono);font-size:.9em;padding:2px 6px;border-radius:6px;background:var(--surface-2)}.markdown pre{padding:14px;border-radius:10px;background:var(--surface-2);overflow:auto}.markdown pre code{padding:0;background:none}.markdown blockquote{margin:0;padding-left:14px;border-left:3px solid var(--border);color:var(--muted)}.markdown table{border-collapse:collapse}.markdown th,.markdown td{border:1px solid var(--border);padding:6px 10px}.viewer{overflow:hidden}.viewer-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 20px;border-bottom:1px solid var(--border);flex-wrap:wrap}.viewer-title{display:flex;align-items:center;gap:14px;min-width:0;flex:1 1 320px}.viewer-title>.i{width:24px;height:24px}.viewer-title>div{min-width:0}.viewer-title h1{font-size:17px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.viewer-title p{margin:2px 0 0;font-size:13px}.viewer-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.viewer-body{padding:20px}.viewer-body.media{padding:0}.video,.video-js,.art-box{display:block;width:100%;aspect-ratio:16 / 9;background:#000}.plyr{--plyr-color-main: var(--accent)}.image-view{position:relative;margin:0;display:grid;place-items:center;min-height:300px;background:repeating-conic-gradient(#0000 0 25%,color-mix(in srgb,var(--text) 3%,transparent) 0 50%) 0 0 / 22px 22px,var(--surface-2)}.image-view img{display:block;max-width:100%;max-height:78vh;object-fit:contain;cursor:zoom-in}.image-view img.zoom{max-height:none;cursor:zoom-out}.nav-btn{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;display:grid;place-items:center;background:#1415188c;color:#fff;cursor:pointer;backdrop-filter:blur(6px);transition:background .15s}.nav-btn:hover{background:#141518cc}.nav-btn.prev{left:14px}.nav-btn.next{right:14px}.pdf{display:block;width:100%;height:80vh;border:0;background:#fff}.code{margin:0;max-height:75vh;overflow:auto;font:13px/1.6 var(--mono);background:var(--surface-2);border-radius:10px;padding:14px 0;counter-reset:ln}.code .ln{display:block;padding:0 16px 0 0;white-space:pre}.code .ln:before{counter-increment:ln;content:counter(ln);display:inline-block;width:48px;padding-right:14px;margin-right:14px;text-align:right;color:var(--muted);opacity:.6;border-right:1px solid var(--border);user-select:none}.audio{display:flex;align-items:center;gap:32px;padding:12px 8px}.audio-cover{width:200px;height:200px;flex:none;display:grid;place-items:center;border-radius:14px;overflow:hidden;background:var(--surface-2);color:var(--muted)}.audio-cover .i{width:56px;height:56px;stroke-width:1.3}.audio-cover img{width:100%;height:100%;object-fit:cover}.audio-main{flex:1;min-width:0}.audio-name{font-weight:600;font-size:22px;letter-spacing:-.012em;margin-bottom:18px;overflow-wrap:anywhere}.audio-time{display:flex;justify-content:space-between;margin-top:4px;font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums}.audio-btns{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:12px;flex-wrap:wrap}.audio-keys,.audio-more{display:flex;align-items:center;gap:8px}.audio-keys .btn{width:42px;height:42px;border-radius:50%}.audio-keys .btn:disabled{opacity:.35;cursor:default}.audio-keys .big{width:56px;height:56px;margin:0 6px;background:var(--text);color:var(--bg)}.audio-keys .big:hover{background:color-mix(in srgb,var(--text) 86%,var(--bg))}.audio-keys .big .i{width:21px;height:21px;fill:currentColor}.audio-keys .flip .i{transform:scaleX(-1)}.audio-more{color:var(--muted)}.audio-more .range{width:96px}.pill{height:32px;padding:0 8px;border:1px solid var(--border);border-radius:9px;background:var(--surface);color:var(--text)}.range{-webkit-appearance:none;appearance:none;width:100%;height:20px;margin:0;background:none;cursor:pointer}.range::-webkit-slider-runnable-track{height:5px;border-radius:5px;background:linear-gradient(var(--accent),var(--accent)) 0 / var(--fill, 0) 100% no-repeat,var(--surface-2)}.range::-moz-range-track{height:5px;border-radius:5px;background:linear-gradient(var(--accent),var(--accent)) 0 / var(--fill, 0) 100% no-repeat,var(--surface-2)}.range::-webkit-slider-thumb{-webkit-appearance:none;width:15px;height:15px;margin-top:-5px;border-radius:50%;background:var(--accent)}.range::-moz-range-thumb{width:15px;height:15px;border:0;border-radius:50%;background:var(--accent)}.playlist{list-style:none;margin:24px 0 0;padding:0;max-height:420px;overflow:auto;border-top:1px solid var(--border)}.playlist button{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;padding:12px 10px;border:0;border-bottom:1px solid color-mix(in srgb,var(--border) 65%,transparent);background:none;text-align:left;cursor:pointer}.playlist button span:nth-child(2){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.playlist button:hover{background:var(--surface-hover)}.playlist button[aria-current]{color:var(--accent-text);font-weight:600}body:has(.has-art){overflow-x:clip}body:has(.has-art):not(.scrolled) .topbar{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}body:has(.has-art):not(.scrolled) .topbar-inner>:is(.btn,.menu>.btn){background:color-mix(in srgb,var(--surface) 82%,transparent)}.hero-film{position:relative;padding-bottom:36px}#hero .hero-film{padding-bottom:28px}#hero .hero-art{top:-132px;height:calc(100% + 132px)}.hero-art{position:absolute;z-index:-1;top:-92px;left:50%;width:100vw;height:calc(100% + 92px);min-height:520px;transform:translate(-50%);overflow:hidden;pointer-events:none}.hero-art img{position:absolute;top:0;right:0;width:max(66%,900px);max-width:100%;height:100%;object-fit:cover;object-position:50% 20%;animation:appear .5s;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-image:linear-gradient(90deg,transparent 6%,rgba(0,0,0,.28) 40%,#000 84%),linear-gradient(#000 55%,transparent);-webkit-mask-composite:source-in;mask-image:linear-gradient(90deg,transparent 6%,rgba(0,0,0,.28) 40%,#000 84%),linear-gradient(#000 55%,transparent);mask-composite:intersect}.hero-main{display:grid;grid-template-columns:236px minmax(0,1fr);gap:40px;align-items:end;padding-top:clamp(20px,7vh,84px)}.hero-main.wide{grid-template-columns:minmax(0,460px) minmax(0,1fr);align-items:center;padding-top:clamp(12px,4vh,40px)}.hero-poster{position:relative;display:grid;place-items:center;aspect-ratio:2 / 3;border-radius:14px;overflow:hidden;background:var(--surface-2);color:var(--muted);box-shadow:var(--shadow-lg)}.hero-main.wide .hero-poster{aspect-ratio:16 / 9}.hero-poster>.i{width:44px;height:44px;stroke-width:1.3}.hero-poster:has(.film-play)>.i{opacity:0}.hero-poster img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:appear .3s}.hero-poster.loading{background:linear-gradient(90deg,var(--surface-2),var(--surface-hover),var(--surface-2));background-size:200% 100%;animation:shimmer 1.2s linear infinite}.hero-poster.loading .film-play{opacity:0}.film-play{position:absolute;display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:#141518a8;color:#fff;transition:transform .2s var(--ease),background .2s}.film-play .i{width:23px;height:23px;fill:#fff;margin-left:3px}.hero-poster:hover .film-play{transform:scale(1.06);background:#141518e0}.hero-text{max-width:760px}.hero-film h1{font-size:clamp(28px,3.6vw,46px);font-weight:680;letter-spacing:-.028em;line-height:1.08;overflow-wrap:anywhere;text-wrap:balance}.hero-sub{margin:8px 0 0;font-size:18px;font-weight:500}.hero-facts{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:14px 0 0;font-size:14.5px}.imdb{display:inline-flex;align-items:center;gap:5px;font-weight:600}.imdb .i{width:16px;height:16px}.imdb b{font-size:12px;font-weight:600;color:var(--muted)}.imdb:hover b{color:var(--text);text-decoration:underline}.tag{font-weight:600;font-size:12px;padding:1px 7px;border:1px solid color-mix(in srgb,var(--text) 32%,transparent);border-radius:5px}.hero-genres{margin:8px 0 0;color:var(--muted)}.hero-plot{margin:14px 0 0;font-size:15.5px;line-height:1.62;text-wrap:pretty}.versions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:20px}.versions>span{color:var(--muted);margin-right:4px}.chip{display:inline-flex;align-items:baseline;gap:7px;padding:6px 12px;border:1px solid var(--border);border-radius:9px;background:var(--surface);font-weight:600;font-size:13.5px}.chip small{font-weight:400;font-size:12px;color:var(--muted)}.chip:hover{background:var(--surface-hover)}.chip.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}.film-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}.film-actions:empty{display:none}.film-actions>.btn,.film-actions>.menu>.btn{height:44px;border-radius:11px}.film-actions .btn-icon{width:44px}.film-actions .btn-primary{padding:0 26px;font-weight:600}.film-actions .btn-primary.play .i{fill:currentColor;width:15px;height:15px}.toggle.on{color:var(--accent-text);border-color:var(--accent)}.toggle.on .i{fill:var(--accent-soft)}.toggle.on[data-do=seen] .i{fill:none;stroke-width:2.8}.hero-left{display:flex;align-items:center;gap:12px;margin:16px 0 0;font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}.hero-left .bar{position:relative;width:200px;border-radius:4px;background:color-mix(in srgb,var(--text) 16%,transparent)}.film-note{margin:12px 0 0;font-size:13px;color:var(--muted)}.film-info{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:28px 56px;margin:8px 0 44px;padding-top:28px;border-top:1px solid var(--border)}.film-info h2,.row-head h2{font-size:18px;font-weight:620}.film-info dl{display:grid;grid-template-columns:92px minmax(0,1fr);gap:9px 16px;margin:14px 0 0}.film-info dt{color:var(--muted)}.film-info dd{margin:0;overflow-wrap:anywhere}.row-section{margin-bottom:36px}.row-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;min-height:32px}.fits .row-nav{display:none}.film-row{display:grid;grid-auto-flow:column;grid-auto-columns:156px;justify-content:start;gap:18px;overflow-x:auto;padding:4px;margin:-4px;scroll-snap-type:x proximity;scroll-padding:4px;scrollbar-width:none}.film-row::-webkit-scrollbar{display:none}.film-row:has(.wide){grid-auto-columns:264px}.film-row .tile{scroll-snap-align:start}.episodes{display:grid}.ep{display:grid;grid-template-columns:216px minmax(0,1fr);gap:22px;align-items:center;padding:14px 12px;margin:0 -12px;border-radius:14px}.ep+.ep{border-top:1px solid color-mix(in srgb,var(--border) 65%,transparent)}.ep:hover,.ep:hover+.ep{border-top-color:transparent}.ep:hover{background:var(--surface-hover)}.ep.current{background:var(--surface-2)}.ep .tile-media{aspect-ratio:16 / 9}.ep:hover .tile-play{opacity:1}.ep-text{display:grid;gap:3px}.ep-text b{font-size:15.5px;font-weight:600}.ep-text .muted{font-size:13px}.ep-plot{margin-top:5px;max-width:78ch;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.modal{width:min(720px,calc(100vw - 32px));max-height:calc(100vh - 48px);padding:26px;border:1px solid var(--border);border-radius:18px;background:var(--surface);color:var(--text);box-shadow:var(--shadow-lg)}.modal::backdrop{background:#0a0b0d9e}.modal h2{font-size:20px;padding-right:44px}.modal-acts{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 4px}.modal.ask{width:min(520px,calc(100vw - 32px))}.modal code{font:12.5px var(--mono)}.modal-x{position:absolute;top:14px;right:14px;z-index:2}.modal.trailer{width:min(1100px,calc(100vw - 32px),calc((100vh - 48px) * 16 / 9));padding:0;overflow:visible;border:0;background:#000}.modal.trailer iframe{display:block;width:100%;aspect-ratio:16 / 9;border:0;border-radius:17px}.modal.trailer .modal-x{top:-46px;right:0;color:#fff}.match-form{display:flex;gap:8px;margin:16px 0}.match-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:16px 14px;min-height:180px}.match-list .tile{cursor:pointer}.match-list>.spinner{grid-column:1 / -1}.match-end{display:flex;gap:8px;margin-top:18px}body.theater-on{overflow:hidden}body.theater-on .topbar,body.theater-on .footer,body.theater-on .quota{display:none}.theater{position:fixed;inset:0;z-index:80;background:#000;color:#fff}.theater>.stage{position:absolute;inset:0;display:grid;isolation:isolate}.theater>.stage>*{grid-area:1 / 1;min-width:0;min-height:0}.theater .art-box,.theater .video,.theater .video-js,.theater .plyr,.theater .plyr__video-wrapper,.theater .dplayer{width:100%;height:100%;aspect-ratio:auto;max-height:none}.theater .spinner{place-self:center;border-color:#fff3;border-top-color:#fff}.theater .empty{align-self:center;color:#c9ccd1}.theater .empty h3{color:#fff}.theater-top{position:absolute;z-index:5;inset:0 0 auto;display:flex;align-items:center;gap:10px;padding:18px 22px 46px;background:linear-gradient(rgba(0,0,0,.7),transparent);pointer-events:none;transition:opacity .25s}.theater-top .btn{pointer-events:auto;color:#fff;width:42px;height:42px;border-radius:50%}.theater-top .btn:hover{background:#ffffff24}.theater-top .btn .i{width:24px;height:24px}.theater-top span{font-size:18px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.seek-note{position:absolute;z-index:7;top:50%;padding:12px 18px;border-radius:12px;background:#141518bd;color:#fff;font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;pointer-events:none;opacity:0;transform:translateY(-50%);transition:opacity .15s}.seek-note.show{opacity:1}.seek-note.left{left:14%}.seek-note.right{right:14%}.theater-top span{flex:1}.theater-quality{pointer-events:auto;height:38px;padding:0 10px;border:0;border-radius:10px;background:#ffffff29;color:#fff;cursor:pointer}.theater-quality option{color:#111;background:#fff}.theater>.gp{z-index:6}.theater>.gp-float{position:absolute;inset:auto 24px 84px auto}.theater.idle{cursor:none}.theater.idle .theater-top{opacity:0}.theater.idle .theater-top .btn{pointer-events:none}.selbar{position:fixed;left:50%;bottom:22px;transform:translate(-50%);z-index:50;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 16px;border:1px solid var(--border);border-radius:14px;background:var(--surface);box-shadow:var(--shadow-lg);animation:pop .2s var(--ease)}.selbar[hidden]{display:none}.selbar #sel-count{font-weight:600;font-size:13.5px;white-space:nowrap}.selbar .btn:disabled{opacity:.45;cursor:default}body:has(.selbar:not([hidden])) main{padding-bottom:90px}.selecting #items :is(.item,a.tile,a.ep){cursor:pointer}.selecting #items .tile-play{display:none}.selecting #items :is(a.tile,a.ep)>.tile-media:after{content:\"\";position:absolute;top:8px;right:8px;z-index:2;width:24px;height:24px;border:2px solid #fff;border-radius:7px;background:#00000073 center / 16px no-repeat}.selecting #items :is(a.tile,a.ep).selected>.tile-media{box-shadow:none}.selecting #items :is(a.tile,a.ep).selected>.tile-media:before{content:\"\";position:absolute;inset:0;z-index:1;border:3px solid var(--accent);border-radius:inherit;background:color-mix(in srgb,var(--accent) 18%,transparent)}.selecting #items :is(a.tile,a.ep).selected>.tile-media:after{border-color:var(--accent);background-color:var(--accent);background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E\")}.selecting #items .tile-seen{opacity:0}@keyframes pop{0%{opacity:0;transform:translate(-50%,8px)}}#toasts{position:fixed;right:20px;bottom:20px;z-index:60;display:flex;flex-direction:column;gap:8px}.toast{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:var(--text);color:var(--bg);font-weight:500;box-shadow:var(--shadow-lg);animation:toast-in .25s var(--ease)}.toast.ok .i{color:#22c55e}.toast.error .i{color:#ef4444}.toast.out{opacity:0;transform:translateY(6px);transition:.25s}@keyframes toast-in{0%{opacity:0;transform:translateY(8px)}}.quota{margin:0 0 20px;font-size:12.5px;color:var(--muted)}.quota-bar{height:6px;margin-top:6px;border-radius:6px;background:var(--surface-2);overflow:hidden}.quota-bar span{display:block;height:100%;background:var(--accent);border-radius:inherit;transition:width .5s var(--ease)}.quota.warn .quota-bar span{background:#ef4444}.footer{font-size:12.5px;color:var(--muted)}body.fixed-footer .footer{position:sticky;bottom:0;background:var(--topbar);backdrop-filter:blur(14px)}.footer-inner{display:flex;justify-content:space-between;gap:12px;padding-top:18px;padding-bottom:18px;flex-wrap:wrap}.footer a:hover{color:var(--text)}.debug{position:fixed;left:16px;bottom:16px;z-index:55;max-width:min(640px,calc(100vw - 32px));background:#0d1117;color:#c9d1d9;border:1px solid #30363d;border-radius:12px;font:12px var(--mono);box-shadow:var(--shadow-lg)}.debug summary{display:flex;align-items:center;gap:8px;padding:8px 12px;cursor:pointer;list-style:none}.debug .badge{background:#1f6feb;color:#fff;border-radius:10px;padding:0 7px}#dbg-log{max-height:280px;overflow:auto;padding:0 12px 10px}.dbg{padding:3px 0;border-top:1px solid #21262d;word-break:break-all}.dbg time{color:#6e7681;margin-right:8px}.dbg.err{color:#ff7b72}.dbg.ok{color:#7ee787}body.auth{display:grid;place-items:center;padding:24px}.auth-card{width:100%;max-width:380px;padding:32px 28px;background:var(--surface);border:1px solid var(--border);border-radius:18px;display:flex;flex-direction:column;gap:16px}.auth-card.center{text-align:center;align-items:center}.auth-card h1{font-size:20px}.auth-card.setup{max-width:480px}.auth-card.setup ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}.auth-card.setup ul span{display:block;font-size:13px}.auth-card.setup code{font-weight:600}.auth-card.setup ol{margin:0;padding-left:20px;font-size:14px;line-height:1.7}.auth-card p{margin:0}.auth-brand{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}.auth-brand .brand-mark{width:44px;height:44px;border-radius:13px}.auth-brand .brand-mark:after{inset:12px 10px}.auth-brand p{color:var(--muted)}.stack{display:flex;flex-direction:column;gap:12px}.field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:500}.divider{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12px}.divider:before,.divider:after{content:\"\";flex:1;height:1px;background:var(--border)}@media(max-width:860px){.hero-main{grid-template-columns:168px minmax(0,1fr);gap:26px;align-items:start}.hero-main.wide{grid-template-columns:minmax(0,1fr)}.hero-main.wide .hero-poster{max-width:560px}.ep{grid-template-columns:168px minmax(0,1fr);gap:16px}.list-head,.row{grid-template-columns:22px minmax(0,1fr) 80px 72px}.col-date,.list-head .col-date{display:none}.row-acts{opacity:1}.row-acts .act:not([data-act]){display:none}.drive-btn .drive-name,.search kbd{display:none}}@media(max-width:600px){.container,.topbar-inner{padding-left:16px;padding-right:16px}.row,.list-head{padding:0 4px}.brand-name{display:none}.list-head,.row{grid-template-columns:22px minmax(0,1fr) 40px;gap:8px}.list-head :is(.col-size,.col-date),.row .col-size{display:none}.toolbar .filter{max-width:none;flex-basis:100%}.folder-acts>.btn,.folder-acts>.menu,.folder-acts>.menu>.btn{flex:1 1 calc(50% - 4px);justify-content:center}.folder-acts>.menu{display:flex}.folder-acts .menu-pop{left:auto;right:0}.selbar{left:12px;right:12px;bottom:12px;transform:none;justify-content:space-between;gap:4px;padding:8px 6px;animation:none}.selbar .btn:not(#sel-all)>span,.selbar [data-menu]>.i:last-child{display:none}.selbar .btn{width:36px;padding:0;justify-content:center}.selbar #sel-all{width:auto;padding:0 4px}.selbar #sel-count{font-size:12.5px;padding-left:4px}.selbar .menu-pop{left:auto;right:-60px}.toolbar-right{width:100%;justify-content:space-between}.count{display:none}.listing.grid #items{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 12px}.posters,.listing.poster .skeleton{grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 12px}.hero-art{height:360px;min-height:0}.hero-art img{width:100%;opacity:.75;-webkit-mask-image:linear-gradient(rgba(0,0,0,.3) 28%,#000 52%,transparent);mask-image:linear-gradient(rgba(0,0,0,.3) 28%,#000 52%,transparent)}.has-art .crumbs>*{color:var(--text)}.hero-main{grid-template-columns:minmax(0,1fr);gap:20px;padding-top:96px}.hero-main.wide{padding-top:4px}.hero-main:not(.wide) .hero-poster{width:132px}.ep{grid-template-columns:128px minmax(0,1fr);gap:14px;align-items:start}.ep-plot{grid-column:1 / -1}.row-nav{display:none}.tile-x{opacity:1}.modal{padding:20px}.audio-btns{justify-content:center}.tile-acts{opacity:1}.viewer-head{padding:14px}.viewer-actions{width:100%}.viewer-actions .btn-primary{flex:1}.audio{flex-direction:column;text-align:center}.film-actions .play{flex:1 0 100%}.film-row{grid-auto-columns:124px;gap:14px}.film-row:has(.wide){grid-auto-columns:220px}.pdf{height:70vh}}@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01ms!important;transition-duration:.01ms!important}}\n"}; // embedded UI, built 2026-12-31
const dev_mode = env('GDI_ENV', environment) !== 'production';

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const BATCH_API = 'https://www.googleapis.com/batch/drive/v3';
const LOCK_TTL = 60 * 1000; // how long a folder's .password check is remembered
const NODE_TTL = 5 * 60 * 1000; // how long a folder's place in the tree is remembered
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const LIST_FIELDS = 'nextPageToken, files(id, name, mimeType, size, modifiedTime, driveId, fileExtension, hasThumbnail, videoMediaMetadata(width, height, durationMillis))';
const SEARCH_FIELDS = LIST_FIELDS.replace('driveId', 'driveId, parents');
const NODE_FIELDS = 'id, name, mimeType, driveId, parents';
const ITEM_FIELDS = 'id, name, mimeType, size, modifiedTime, createdTime, driveId, fileExtension, parents, hasThumbnail, videoMediaMetadata(width, height, durationMillis)';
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

// `stable` gives the same token for the same text, so a file keeps one URL and browsers can cache it.
async function seal(text, stable) {
  const k = await keys();
  const iv = stable ? new Uint8Array(await crypto.subtle.sign('HMAC', k.mac, enc.encode('iv|' + text))).slice(0, 16) : crypto.getRandomValues(new Uint8Array(16));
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
  // The expiry moves in steps of up to a day, so a file's link stays the same between visits.
  const life = 86400000 * authConfig.file_link_expiry;
  const step = Math.max(1, Math.min(86400000, life / 8));
  const payload = { i: file_id, d: drive_order, e: Math.ceil((Date.now() + life) / step) * step, h: visitor.host };
  if (authConfig.enable_ip_lock && visitor.ip) payload.p = visitor.ip;
  return '/download.aspx?t=' + (await seal(JSON.stringify(payload), true));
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
      fields: LIST_FIELDS.replace('nextPageToken, ', '').replace('modifiedTime', 'createdTime, modifiedTime'),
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
  async visible(files, ownRootOnly = !authConfig.search_all_drives) {
    const places = await this.locate(files, ownRootOnly);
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

  // The newest videos in this drive, for the "Recently added" row.
  async recentVideos() {
    const params = { includeItemsFromAllDrives: true, supportsAllDrives: true, corpora: 'user' };
    if (this.isSharedDrive) { params.corpora = 'drive'; params.driveId = this.root.id; }
    const r = await this.apiJSON('/files', { ...params, q: "trashed = false and mimeType contains 'video/'", orderBy: 'createdTime desc', fields: SEARCH_FIELDS, pageSize: 40 });
    return (await this.visible(r?.files || [], true)).slice(0, 20);
  }

  // Returns [path, driveOrder] for an item inside a configured root, or null.
  async findPathById(id) {
    const item = await this.findItemById(id);
    if (!item || isPasswordFile(item)) return null;
    const [place] = await this.locate([item]);
    if (!place) return null;
    return [placePath(place, item), place.order];
  }
}

// Path of a located item below its root; folders end with a slash.
function placePath(place, item) {
  const path = '/' + place.names.map(encodeURIComponent).join('/');
  return place.names.length && item.mimeType === FOLDER_MIME ? path + '/' : path;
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
  const out = { ...rest, id: await seal(id + '|' + gd.order, true), ...extra };
  if (file.mimeType !== FOLDER_MIME) out.link = await generateLink(id, gd.order, visitor);
  return out;
}

async function openId(token) {
  const [id, order] = (await unseal(token)).split('|');
  return { id, order: Number(order) || 0 };
}

// ---------------------------------------------------------------------------
// Film and series details (IMDb id and rating, poster, plot, cast, episodes) from Cinemeta,
// a free catalogue that needs no key. Only a title, year or IMDb id is ever sent to it.
// ---------------------------------------------------------------------------
const MOVIE_API = 'https://v3-cinemeta.strem.io';

async function movieFetch(path) {
  const res = await fetch(MOVIE_API + path, { signal: AbortSignal.timeout(8000), cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400, '400-599': 0 } } });
  if (res.status === 404) return {};
  if (!res.ok) throw new Error('Movie lookup failed: ' + res.status);
  return res.json();
}

const PART_NUMBERS = { one: '1', two: '2', three: '3', four: '4', five: '5', i: '1', ii: '2', iii: '3', iv: '4', v: '5' };
// "K.G.F: Chapter Two" and "KGF Chapter 2" both become "kgf chapter 2".
function plainTitle(s) {
  return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f'’`.]/g, '').toLowerCase().replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().replace(/^the /, '')
    .replace(/\b(part|chapter|vol|volume) (\w+)/g, (all, word, n) => word + ' ' + (PART_NUMBERS[n] || n));
}
// 0..1: how much two titles have in common, by words or (for spellings like "Se7en") by letter pairs.
function likeness(a, b) {
  if (a === b) return 1;
  const share = (x, y) => { const left = [...y]; const n = x.filter(v => { const i = left.indexOf(v); if (i >= 0) left.splice(i, 1); return i >= 0; }).length; return x.length + y.length ? (2 * n) / (x.length + y.length) : 0; };
  const pairs = s => Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2));
  return Math.min(0.99, Math.max(share(a.split(' '), b.split(' ')), share(pairs(a), pairs(b))));
}

async function searchMovies(type, title) {
  const d = await movieFetch(`/catalog/${type}/top/search=${encodeURIComponent(title)}.json`);
  return (d.metas || []).filter(m => /^tt\d+$/.test(m.id));
}

// The search result that is this title, or null. A wrong poster is worse than none, so without a
// year only the exact title counts.
function bestMovie(found, title, year, type) {
  const want = plainTitle(title);
  let best = null;
  found.forEach((m, rank) => {
    const same = likeness(want, plainTitle(m.name));
    const [, from, to] = String(m.releaseInfo || '').match(/(\d{4})(?:\D+(\d{4})?)?/) || [];
    let off = 0;
    if (year) {
      if (!from) return;
      off = Math.abs(year - from);
      if (type === 'series' && year >= from && year <= (to || 9999)) off = 0;
      if (off > 1 || same < (rank === 0 && off === 0 ? 0.5 : 0.65)) return;
    } else if (same < 1) return;
    const score = same * 10 - off * 1.5 - rank * 0.05;
    if (!best || score > best.score) best = { score, id: m.id };
  });
  return best && best.id;
}

const httpsUrl = u => (typeof u === 'string' && u.startsWith('https://') ? u : undefined);
function movieDetails(m, type, season) {
  const names = v => (Array.isArray(v) ? v : v ? String(v).split(/,\s*/) : []).filter(Boolean).slice(0, 12);
  const out = {
    id: m.imdb_id || m.id, type, title: m.name, year: String(m.releaseInfo || m.year || ''), rating: Number(m.imdbRating) || undefined,
    runtime: parseInt(m.runtime, 10) || undefined, genres: names(m.genres || m.genre), plot: m.description || '', cast: names(m.cast),
    director: names(m.director), writer: names(m.writer), country: m.country || '', awards: m.awards || '',
    poster: httpsUrl(m.poster), backdrop: httpsUrl(m.background), logo: httpsUrl(m.logo),
    trailer: /^[\w-]{11}$/.test(m.trailers?.[0]?.source) ? m.trailers[0].source : undefined,
  };
  if (type === 'series' && season) {
    out.season = season;
    out.episodes = (m.videos || []).filter(v => v.season === season).map(v => ({ n: v.episode || v.number, title: v.name || v.title, plot: v.overview || v.description || '', date: v.released || v.firstAired, image: httpsUrl(v.thumbnail) }));
  }
  return out;
}

async function movieInfo(sp) {
  const text = k => String(sp.get(k) || '').trim().slice(0, 120);
  const type = sp.get('type') === 'series' ? 'series' : 'movie';
  // ?find= lists possible matches, for choosing the right one by hand.
  if (text('find')) {
    const lists = await Promise.all([type, type === 'movie' ? 'series' : 'movie'].map(async t => (await searchMovies(t, text('find'))).slice(0, 8).map(m => ({ id: m.id, type: t, title: m.name, year: m.releaseInfo || '', poster: httpsUrl(m.poster) }))));
    return { results: lists.flat() };
  }
  const year = /^(19|20)\d\d$/.test(text('year')) ? Number(text('year')) : 0;
  const season = Number(sp.get('season')) || 0;
  let id = /^tt\d{6,9}$/.test(text('id')) ? text('id') : '';
  const given = !!id;
  if (!id && text('title')) id = bestMovie(await searchMovies(type, text('title')), text('title'), year, type);
  if (!id) return { id: null };
  for (const t of given ? [type, type === 'movie' ? 'series' : 'movie'] : [type]) {
    const m = (await movieFetch(`/meta/${t}/${id}.json`)).meta;
    if (m?.name) return movieDetails(m, t, season);
  }
  return { id: null };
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
      result.data.files = await Promise.all(found.map(({ file, place }) => publicFile(file, gd, visitor, { rootIdx: place.order, path: `/${place.order}:${placePath(place, file)}` })));
      return json(result);
    }
    if (command === 'recent' && method === 'POST') {
      const found = await gd.recentVideos();
      return json({ files: await Promise.all(found.map(({ file, place }) => publicFile(file, gd, visitor, { path: `/${place.order}:${placePath(place, file)}` }))) });
    }
    if (command === 'movie' && method === 'GET') {
      if (!uiConfig.movie_info || !fromThisSite(request, url)) return json({ error: { message: 'Not available' } }, 403);
      try {
        const info = await movieInfo(url.searchParams);
        return json(info, 200, { 'Cache-Control': `private, max-age=${info.id || info.results ? 604800 : 21600}` });
      } catch (err) {
        console.error(String(err && err.message));
        return json({ error: { message: 'Movie details are unavailable right now' } }, 502, { 'Cache-Control': 'no-store' });
      }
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
