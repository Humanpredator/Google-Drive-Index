// Google Drive Index (GDI) v3.2.1 · build 2d459cd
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
  "version": "3.2.1", // do not edit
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
  "allow_selecting_files": true, // checkboxes to copy many links at once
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

const GDI_VERSION = '3.2.1';
const GDI_BUILD = '2d459cd'; // short fingerprint of this code, set by the build script
const GDI_ASSETS = {"hash":"3af390eff3","js":"(()=>{\"use strict\";const B=window.__GDI||{},T=B.ui||{},U=B.player||{},te=B.drives||[],p=(e,n=document)=>n.querySelector(e),V=(e,n=document)=>Array.from(n.querySelectorAll(e)),l=e=>String(e??\"\").replace(/[&<>\"']/g,n=>({\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"})[n]),fn=e=>new Promise(n=>setTimeout(n,e)),Pe=e=>{try{return decodeURIComponent(e)}catch{return e}},Ee=(e,n)=>`${e.toLocaleString()} ${n}${e===1?\"\":\"s\"}`;function Y(e){const n=Number(e);if(!isFinite(n)||n<0||e===void 0||e===null||e===\"\")return\"\";const t=[\"B\",\"KB\",\"MB\",\"GB\",\"TB\",\"PB\"];let a=0,i=n;for(;i>=1024&&a<t.length-1;)i/=1024,a++;return(a===0?i:i.toFixed(i<10?2:1))+\" \"+t[a]}const hn=new Intl.DateTimeFormat(void 0,{year:\"numeric\",month:\"short\",day:\"numeric\"}),gn=new Intl.DateTimeFormat(void 0,{dateStyle:\"medium\",timeStyle:\"short\"}),Ye=(e,n)=>{if(!e)return\"\";const t=new Date(e);return isNaN(t)?\"\":(n?gn:hn).format(t)},re=e=>(T.second_domain_for_dl&&T.downloaddomain?T.downloaddomain:location.origin)+e,Ot=e=>location.origin+e,dt=e=>Ot(e)+\"&preview=1\";function K(e){return K.cache=K.cache||{},K.cache[e]||(K.cache[e]=new Promise((n,t)=>{const a=document.createElement(\"script\");a.src=e,a.async=!0,a.onload=n,a.onerror=()=>t(new Error(\"Failed to load \"+e)),document.head.appendChild(a)}))}function pt(e){if(p(`link[href=\"${e}\"]`))return;const n=document.createElement(\"link\");n.rel=\"stylesheet\",n.href=e,document.head.appendChild(n)}async function ye(e,n=\"Link copied\"){try{await navigator.clipboard.writeText(e)}catch{const a=document.createElement(\"textarea\");a.value=e,a.style.position=\"fixed\",a.style.opacity=\"0\",document.body.appendChild(a),a.select(),document.execCommand(\"copy\"),a.remove()}$e(n)}const ze='<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/><path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/>',Nt={folder:'<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>',file:ze,text:ze+'<path d=\"M16 13H8M16 17H8M10 9H8\"/>',sheet:ze+'<path d=\"M8 13h8M8 17h8M12 11v8\"/>',slides:ze+'<rect x=\"8\" y=\"12\" width=\"8\" height=\"6\" rx=\"1\"/>',pdf:ze+'<path d=\"M9 15h1.5a1.5 1.5 0 0 0 0-3H9v6M15 12v6M15 12h2\"/>',image:'<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21\"/>',video:'<path d=\"m22 8-6 4 6 4V8Z\"/><rect width=\"14\" height=\"12\" x=\"2\" y=\"6\" rx=\"2\"/>',audio:'<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>',archive:'<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4\"/>',code:'<path d=\"m16 18 6-6-6-6M8 6l-6 6 6 6\"/>',drive:'<path d=\"M22 12H2\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/><path d=\"M6 16h.01M10 16h.01\"/>',search:'<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.3-4.3\"/>',download:'<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5M12 15V3\"/>',link:'<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>',right:'<path d=\"m9 18 6-6-6-6\"/>',left:'<path d=\"m15 18-6-6 6-6\"/>',down:'<path d=\"m6 9 6 6 6-6\"/>',sun:'<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/>',moon:'<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>',auto:'<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\"/><path d=\"M8 21h8M12 17v4\"/>',grid:'<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1.5\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1.5\"/>',list:'<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>',logout:'<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><path d=\"m16 17 5-5-5-5M21 12H9\"/>',x:'<path d=\"M18 6 6 18M6 6l12 12\"/>',check:'<path d=\"M20 6 9 17l-5-5\"/>',copy:'<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>',external:'<path d=\"M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>',home:'<path d=\"m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/><path d=\"M9 22V12h6v10\"/>',alert:'<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 8v4M12 16h.01\"/>',lock:'<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>',sort:'<path d=\"m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16\"/>',mail:'<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/><path d=\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\"/>',more:'<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>',play:'<path d=\"M6 3l14 9-14 9V3z\"/>',back:'<path d=\"M19 12H5M12 19l-7-7 7-7\"/>',restart:'<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>',pause:'<path d=\"M6 4h4v16H6zM14 4h4v16h-4z\"/>',star:'<path d=\"M11.5 2.3a.55.55 0 0 1 1 0l2.6 5.4 5.9.9a.55.55 0 0 1 .3 1l-4.3 4.2 1 5.9a.55.55 0 0 1-.8.6L12 17.5l-5.2 2.8a.55.55 0 0 1-.8-.6l1-5.9L2.700 9.600a.55.55 0 0 1 .3-1l5.900-.9z\"/>',film:'<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M7 3v18M17 3v18M3 8h4M3 12h18M3 16h4M17 8h4M17 16h4\"/>',bookmark:'<path d=\"m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z\"/>',next:'<path d=\"M5 4l10 8-10 8V4zM19 5v14\"/>',prev:'<path d=\"M19 20 9 12l10-8v16zM5 19V5\"/>',volume:'<path d=\"M11 5 6 9H2v6h4l5 4V5zM15.500 8.500a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14\"/>',posters:'<rect width=\"7\" height=\"18\" x=\"3\" y=\"3\" rx=\"1.5\"/><rect width=\"7\" height=\"18\" x=\"14\" y=\"3\" rx=\"1.5\"/>',bug:'<path d=\"M8 2l1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3 3 0 1 1 6 0v1\"/><path d=\"M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4\"/>'},g=(e,n=\"\")=>`<svg class=\"i ${n}\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">${Nt[e]||Nt.file}</svg>`,F=\"application/vnd.google-apps.folder\",Rt={video:[\"mp4\",\"webm\",\"mkv\",\"mov\",\"m4v\",\"avi\",\"wmv\",\"flv\",\"mpg\",\"mpeg\",\"ts\",\"3gp\",\"asf\",\"rm\",\"rmvb\",\"m3u8\"],audio:[\"mp3\",\"flac\",\"wav\",\"ogg\",\"oga\",\"opus\",\"m4a\",\"aac\",\"wma\",\"alac\"],image:[\"jpg\",\"jpeg\",\"png\",\"gif\",\"webp\",\"avif\",\"bmp\",\"svg\",\"ico\",\"tif\",\"tiff\",\"heic\"],archive:[\"zip\",\"rar\",\"7z\",\"tar\",\"gz\",\"bz2\",\"xz\",\"iso\"],code:[\"txt\",\"md\",\"markdown\",\"json\",\"js\",\"mjs\",\"ts\",\"tsx\",\"jsx\",\"css\",\"scss\",\"html\",\"htm\",\"xml\",\"yml\",\"yaml\",\"toml\",\"ini\",\"cfg\",\"conf\",\"log\",\"csv\",\"tsv\",\"srt\",\"vtt\",\"ass\",\"nfo\",\"sh\",\"bat\",\"ps1\",\"py\",\"rb\",\"php\",\"go\",\"rs\",\"java\",\"kt\",\"c\",\"h\",\"cpp\",\"hpp\",\"cs\",\"swift\",\"sql\",\"lua\",\"r\",\"dart\",\"env\",\"gitignore\"],sheet:[\"xls\",\"xlsx\",\"ods\"],slides:[\"ppt\",\"pptx\",\"odp\"],text:[\"doc\",\"docx\",\"odt\",\"rtf\",\"epub\"]},Ae={\"application/vnd.google-apps.document\":{name:\"Google Doc\",icon:\"text\",formats:[\"pdf\",\"docx\",\"txt\"]},\"application/vnd.google-apps.spreadsheet\":{name:\"Google Sheet\",icon:\"sheet\",formats:[\"pdf\",\"xlsx\",\"csv\"]},\"application/vnd.google-apps.presentation\":{name:\"Google Slides\",icon:\"slides\",formats:[\"pdf\",\"pptx\"]},\"application/vnd.google-apps.drawing\":{name:\"Google Drawing\",icon:\"image\",formats:[\"png\",\"pdf\"]}};function le(e){return(e.fileExtension||(e.name.includes(\".\")?e.name.split(\".\").pop():\"\")).toLowerCase()}function ce(e){if(e.mimeType===F)return\"folder\";if(Ae[e.mimeType])return\"gdoc\";const n=le(e),t=e.mimeType||\"\";if(n===\"pdf\"||t===\"application/pdf\")return\"pdf\";for(const a of[\"video\",\"audio\",\"image\"])if(Rt[a].includes(n)||t.startsWith(a+\"/\"))return a;for(const a of[\"archive\",\"code\",\"sheet\",\"slides\",\"text\"])if(Rt[a].includes(n))return a;return t.startsWith(\"text/\")?\"code\":\"file\"}function mt(e){const n=ce(e);return n===\"gdoc\"?g(Ae[e.mimeType].icon,\"t-gdoc\"):g(n===\"file\"?\"file\":n,\"t-\"+n)}async function we(e,n={},t=3){let a;for(let i=0;i<t;i++)try{const o=await fetch(e,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify(n)}),s=await o.json().catch(()=>null);if(o.status===401&&B.login)return location.href=\"/login?error=\"+encodeURIComponent(s?.error?.message||\"Please sign in\"),new Promise(()=>{});if(!o.ok)throw new Error(s?.error?.message||s?.message||`Request failed (${o.status})`);if(!s)throw new Error(\"Empty response\");return s}catch(o){if(a=o,/not found|invalid/i.test(o.message))break;i<t-1&&await fn(700*(i+1))}throw a}const Oe=e=>\"gdi-pw:\"+e;function ut(e){for(let n=e.replace(/[^/]*$/,\"\");n;n=n.replace(/[^/]*\\/$/,\"\")){const t=sessionStorage.getItem(Oe(n));if(t!==null)return t}return\"\"}const Qe=new Map;function $e(e,n=\"ok\",t=2600){let a=p(\"#toasts\");a||(a=document.createElement(\"div\"),a.id=\"toasts\",document.body.appendChild(a));const i=document.createElement(\"div\");i.className=\"toast \"+n,i.innerHTML=g(n===\"error\"?\"alert\":\"check\")+`<span>${l(e)}</span>`,a.appendChild(i),setTimeout(()=>{i.classList.add(\"out\"),setTimeout(()=>i.remove(),250)},t)}const R={get theme(){return localStorage.getItem(\"gdi-theme\")||\"auto\"},set theme(e){localStorage.setItem(\"gdi-theme\",e)},get view(){return localStorage.getItem(\"gdi-view\")||(T.default_view===\"grid\"?\"grid\":\"list\")},set view(e){localStorage.setItem(\"gdi-view\",e)},get media(){return localStorage.getItem(\"gdi-media-view\")||\"poster\"},set media(e){localStorage.setItem(\"gdi-media-view\",e)},get sort(){try{return JSON.parse(localStorage.getItem(\"gdi-sort\"))||{by:\"name\",dir:1}}catch{return{by:\"name\",dir:1}}},set sort(e){localStorage.setItem(\"gdi-sort\",JSON.stringify(e))}};function ft(){let e=R.theme;if([\"auto\",\"light\",\"dark\"].includes(e)||(e=\"auto\"),e===\"auto\"){const t=String(T.theme||\"auto\").toLowerCase();t===\"auto\"?e=matchMedia(\"(prefers-color-scheme: dark)\").matches?\"dark\":\"light\":e=[\"dark\",\"darkly\",\"cyborg\",\"slate\",\"solar\",\"superhero\",\"vapor\",\"quartz\"].includes(t)?\"dark\":\"light\"}document.documentElement.dataset.theme=e;const n=p(\"#theme-btn\");n&&(n.innerHTML=g(R.theme===\"auto\"?\"auto\":R.theme===\"dark\"?\"moon\":\"sun\"),n.title=\"Theme: \"+R.theme)}matchMedia(\"(prefers-color-scheme: dark)\").addEventListener?.(\"change\",ft);function Je(){const e=location.pathname,n=new URLSearchParams(location.search);if(e===\"/fallback\")return{page:n.has(\"a\")?\"file\":\"list\",fallback:!0,id:n.get(\"id\")||\"\",drive:0,play:n.has(\"play\"),t:+n.get(\"t\")||0};let t=e.match(/^\\/(\\d+):search$/);return t?{page:\"search\",drive:+t[1],q:n.get(\"q\")||\"\"}:(t=e.match(/^\\/(\\d+):(\\/.*)$/),t?{page:t[2].endsWith(\"/\")?\"list\":\"file\",drive:+t[1],path:t[2],play:n.has(\"play\"),t:+n.get(\"t\")||0}:{page:\"home\",drive:0})}let O=0,z=Je();function q(e,n=!1){if(e===location.pathname+location.search&&!n)return;const t=!n&&z.page===\"file\"&&!z.play&&/[?&]play=/.test(e);history[n?\"replaceState\":\"pushState\"]({y:0,film:t},\"\",e),Ie(),window.scrollTo(0,0)}document.addEventListener(\"click\",e=>{const n=e.target.closest(\"a[href]\");if(!n||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||n.target||n.hasAttribute(\"download\")||n.dataset.native!==void 0)return;const t=new URL(n.href,location.href);t.origin===location.origin&&/^\\/(\\d+:|fallback$|$)/.test(t.pathname)&&(e.preventDefault(),q(t.pathname+t.search))});let Ze=\"\";window.addEventListener(\"popstate\",()=>{Ze&&(history.replaceState(history.state,\"\",Ze),document.title=\"\"),Ze=\"\",Ie()});function bn(){return T.logo_image&&T.logo_link_name?`<img src=\"${l(T.logo_link_name)}\" alt=\"${l(B.siteName)}\" style=\"${T.logo_height?`height:${l(T.logo_height)};`:\"height:28px;\"}${T.logo_width?`width:${l(T.logo_width)};`:\"\"}\">`:`<span class=\"brand-mark\"></span><span class=\"brand-name\">${l(T.logo_link_name||B.siteName)}</span>`}function vn(){document.body.classList.toggle(\"fixed-header\",T.fixed_header!==!1),document.body.classList.toggle(\"fixed-footer\",!!T.fixed_footer),Jn.innerHTML=`\n<header class=\"topbar\">\n  <div class=\"topbar-inner\">\n    <a class=\"brand\" href=\"/\">${bn()}</a>\n    ${te.length>1?`<div class=\"menu\" id=\"drive-menu\">\n      <button class=\"btn btn-ghost drive-btn\" data-menu>${g(\"drive\")}<span class=\"drive-name\"></span>${g(\"down\",\"sm\")}</button>\n      <div class=\"menu-pop\">${te.map((n,t)=>`<a class=\"menu-item\" data-drive=\"${t}\" href=\"/${t}:/\">${g(\"drive\")}<span>${l(n)}</span></a>`).join(\"\")}</div>\n    </div>`:\"\"}\n    <form class=\"search\" id=\"search-form\" role=\"search\">\n      ${g(\"search\")}\n      <input id=\"search-input\" type=\"search\" name=\"q\" placeholder=\"Search files\" autocomplete=\"off\" aria-label=\"Search\">\n      <kbd>/</kbd>\n    </form>\n    <div class=\"top-actions\">\n      ${T.contact_link?`<a class=\"btn btn-ghost btn-icon\" href=\"${l(T.contact_link)}\" target=\"_blank\" rel=\"noopener\" title=\"Contact\">${g(\"mail\")}</a>`:\"\"}\n      <button class=\"btn btn-ghost btn-icon\" id=\"theme-btn\" type=\"button\"></button>\n      ${B.login&&T.show_logout_button!==!1?`<a class=\"btn btn-ghost btn-icon\" href=\"/logout\" data-native title=\"Sign out\">${g(\"logout\")}</a>`:\"\"}\n    </div>\n  </div>\n  <div class=\"progress\" id=\"progress\"></div>\n</header>\n<main id=\"content\" class=\"container\"></main>\n${T.show_quota?'<div class=\"container\"><div class=\"quota\" id=\"quota\" hidden><div class=\"quota-text\"></div><div class=\"quota-bar\"><span></span></div></div></div>':\"\"}\n<footer class=\"footer\"${T.hide_footer?\" hidden\":\"\"}>\n  <div class=\"container footer-inner\">\n    <span>\\xA9 ${l(T.copyright_year||new Date().getFullYear())} ${T.company_link?`<a href=\"${l(T.company_link)}\" target=\"_blank\" rel=\"noopener\">${l(T.company_name||B.siteName)}</a>`:l(T.company_name||B.siteName)}</span>\n    ${T.credit?`<span class=\"muted\">Powered by <a href=\"https://gitlab.com/GoogleDriveIndex/Google-Drive-Index\" target=\"_blank\" rel=\"noopener\">Google Drive Index</a> v${l(B.version)} (${l(B.build)})</span>`:\"\"}\n  </div>\n</footer>\n<div class=\"selbar\" id=\"selbar\" hidden>\n  <span id=\"sel-count\"></span>\n  <button class=\"btn btn-sm\" id=\"sel-copy\">${g(\"copy\")}Copy links</button>\n  <button class=\"btn btn-sm btn-ghost btn-icon\" id=\"sel-clear\" title=\"Clear selection\">${g(\"x\")}</button>\n</div>`,p(\"#theme-btn\").addEventListener(\"click\",()=>{R.theme={auto:\"light\",light:\"dark\",dark:\"auto\"}[R.theme]||\"auto\",ft(),$e(\"Theme: \"+R.theme)}),ft(),p(\"#search-form\").addEventListener(\"submit\",n=>{n.preventDefault();const t=p(\"#search-input\").value.trim();t&&q(`/${z.drive||0}:search?q=${encodeURIComponent(t)}`)}),document.addEventListener(\"click\",n=>{const t=n.target.closest(\"[data-menu]\");V(\".menu.open\").forEach(a=>{(!t||a!==t.parentElement)&&a.classList.remove(\"open\")}),t&&(n.preventDefault(),t.setAttribute(\"aria-expanded\",t.parentElement.classList.toggle(\"open\")))}),document.addEventListener(\"keydown\",n=>{const t=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);n.key===\"/\"&&!t&&(n.preventDefault(),p(\"#search-input\").focus()),n.key===\"Escape\"&&!n.defaultPrevented&&(V(\".menu.open\").forEach(a=>a.classList.remove(\"open\")),t&&document.activeElement.blur(),ht())}),p(\"#sel-copy\").addEventListener(\"click\",()=>{const n=Array.from(de.values());n.length&&ye(n.join(`\n`),Ee(n.length,\"link\")+\" copied\")}),p(\"#sel-clear\").addEventListener(\"click\",ht);const e=()=>document.body.classList.toggle(\"scrolled\",scrollY>24);addEventListener(\"scroll\",e,{passive:!0}),T.show_quota&&wn(),T.debug_mode&&Xe.mount()}function yn(){const e=p(\".drive-name\");e&&(e.textContent=te[z.drive]||te[0]||\"\"),V(\"#drive-menu .menu-item\").forEach(t=>t.classList.toggle(\"active\",+t.dataset.drive===z.drive&&z.page!==\"home\"));const n=p(\"#search-input\");n&&(n.value=z.page===\"search\"?z.q:\"\"),p(\"#drive-menu\")?.toggleAttribute(\"hidden\",z.page===\"home\")}function ke(e){const n=p(\"#progress\");n&&n.classList.toggle(\"on\",e)}async function wn(){try{const t=(await(await fetch(`/${z.drive||0}:quota`)).json()).storageQuota;if(!t)return;const a=+t.usage||0,i=+t.limit||0,o=i?Math.min(100,a/i*100):0,s=p(\"#quota\");p(\".quota-text\",s).textContent=i?`${Y(a)} of ${Y(i)} used (${o.toFixed(1)}%)`:`${Y(a)} used`,p(\".quota-bar span\",s).style.width=o+\"%\",s.classList.toggle(\"warn\",o>90),s.hidden=!1}catch{}}const de=new Map;function et(){const e=p(\"#selbar\");if(!e)return;e.hidden=de.size===0,p(\"#sel-count\").textContent=Ee(de.size,\"file\")+\" selected\";const n=p(\"#select-all\");if(n){const t=V(\".row-check\");n.checked=t.length>0&&t.every(a=>a.checked),n.indeterminate=!n.checked&&t.some(a=>a.checked)}}function ht(){de.clear(),V(\".row-check\").forEach(e=>{e.checked=!1,e.closest(\".item\")?.classList.remove(\"selected\")}),et()}function tt(e){return`<nav class=\"crumbs\" aria-label=\"Breadcrumb\">${e.map((n,t)=>{const a=t===e.length-1,i=`${n.icon?g(n.icon,\"sm\"):\"\"}<span>${l(n.label)}</span>`;return(t?g(\"right\",\"sep\"):\"\")+(a||!n.href?`<span class=\"crumb current\" title=\"${l(n.label)}\">${i}</span>`:`<a class=\"crumb\" href=\"${l(n.href)}\" title=\"${l(n.label)}\">${i}</a>`)}).join(\"\")}</nav>`}function gt(e,n,t){const a=[{label:te[e]||\"Drive\",href:`/${e}:/`,icon:\"drive\"}],i=n.split(\"/\").filter(Boolean);let o=`/${e}:/`;return i.forEach((s,c)=>{const m=c===i.length-1;o+=s+(m&&t?\"\":\"/\"),a.push({label:Pe(s),href:o})}),te.length>1&&a.unshift({label:\"Home\",href:\"/\",icon:\"home\"}),tt(a)}const ue=(e,n,t=\"\",a=\"\")=>`<div class=\"empty\">${g(e)}<h3>${l(n)}</h3>${t?`<p>${l(t)}</p>`:\"\"}${a}</div>`,Se=e=>ue(\"alert\",\"Something went wrong\",String(e?.message||e),'<button class=\"btn\" onclick=\"location.reload()\">Try again</button>'),bt=e=>`<div class=\"skeleton\">${'<div class=\"sk-row\"><span></span><span></span><span></span></div>'.repeat(e)}</div>`;function ie(e){document.title=e?`${e} \\xB7 ${B.siteName}`:B.siteName}const $n=/\\b(2160p|1440p|1080p|720p|480p|360p|4K|UHD|HDR10\\+?|HDR|Dolby[ .]?Vision|DV|10bit|x26[45]|H\\.?26[45]|HEVC|AVC|AV1|Blu-?Ray|BDRip|BRRip|REMUX|WEB[-. ]?DL|WEB[-. ]?Rip|HDTV|HDRip|DVDRip|DDP?\\+?[. ]?[257]\\.[01]|DTS(?:-HD)?|TrueHD|Atmos|AAC(?:[. ]?[257]\\.[01])?|FLAC)(?![a-z0-9])/gi,kn=/(?:^|[^a-z0-9])(?:S(\\d{1,2})[. _-]?E(\\d{1,3})(?!\\d)|(\\d{1,2})x(\\d{2,3})(?![\\dp]))/i,xn=/(?:^|[^a-z0-9])(?:season[ ._-]*|S)(\\d{1,2})(?![a-z0-9])/i,vt=/^(?:season|series|s)[ ._-]*(\\d{1,2})\\b/i,Ft=/[[({]?\\s*(?:imdb(?:id)?[-=: ]*)?\\b(tt\\d{7,9})\\b\\s*[\\])}]?/i,Bt=/\\b(movies?|films?|cinema)\\b/i,Ut=/\\b(tv|series|web ?series|shows?|anime|serials?)\\b/i,Mn=/^(action|adventure|animation|anime|comedy|crime|documentar(y|ies)|drama|family|fantasy|horror|kids|musicals?|mystery|romance|sci-?fi|thriller|war|western|classics?|new|old|others?|misc|extras?|subs?|subtitles|samples?|trailers?|downloads?|uploads?|tamil|telugu|hindi|malayalam|kannada|english|korean|japanese|dubbed|hollywood|bollywood|kollywood|tollywood|\\d+p|4k)$/i,Ln=/(\\S)\\s+(tamil|telugu|hindi|malayalam|kannada|bengali|marathi|punjabi|korean|japanese|dual audio|multi audio|multi|dubbed)$/i,Q=e=>e.normalize(\"NFKD\").replace(/[\\u0300-\\u036f'’.]/g,\"\").toLowerCase().replace(/[^\\p{L}\\p{M}\\p{N}]+/gu,\" \").trim();function yt(e,n){let t=n?e:e.replace(/\\.[a-z0-9]{2,5}$/i,\"\");const a=(t.match(Ft)||[])[1]||\"\";a&&(t=t.replace(Ft,\" \").trim());for(let b=0;b<2;b++)t=t.replace(/^\\s*(?:\\[[^\\]]*\\]|@\\S+|www\\.\\S+)\\s*[-–_]*\\s*/i,\"\")||t;const i=b=>(/\\s/.test(b.trim())?b.replace(/_/g,\" \"):b.replace(/[._]+/g,\" \")).replace(/\\s+/g,\" \").replace(/^[\\s.–-]+|[\\s.([{–-]+$/g,\"\"),o=[...t.matchAll($n)],s=[...new Map(o.map(b=>[b[0].toLowerCase(),b[0].replace(/^(DDP?\\+?|AAC)[. ]/i,\"$1 \")])).values()].slice(0,5);let c=o.length?o[0].index:t.length;const m=n?null:t.match(kn),u=m?null:t.match(xn),y=[...t.slice(0,c).matchAll(/(?<![\\dp])(?:19|20)\\d{2}(?![\\dp]|[-._ ]\\d\\d[-._ ]\\d\\d)/g)].filter(b=>b.index>0),M=y.length?y[y.length-1]:null;let $=\"\";if(m){const b=m.index+m[0].length;$=c>b?i(t.slice(b,c)):\"\",c=Math.min(c,m.index)}u&&u.index>0&&(c=Math.min(c,u.index)),M&&(c=Math.min(c,M.index));const w=i(t.slice(0,c)).replace(Ln,\"$1\"),j=(t.slice(c).match(/\\b(?:cd|disc|disk|part|pt)[ ._-]?(\\d)\\b/i)||[])[1]||\"\";return{title:w||i(t)||e,named:!!w,year:M?M[0]:\"\",imdb:a,tags:s,sub:$,disc:j,season:m?+(m[1]||m[3]):u?+u[1]:0,ep:m?+(m[2]||m[4]):0,type:m||u?\"series\":\"movie\"}}const wt=new Map;function pe(e,n=[]){const t=n.join(\"/\")+\"/\"+e.name;if(wt.has(t))return wt.get(t);const a=e.mimeType===F,i=yt(e.name,a),o=n.slice(-2).join(\" / \"),s=((n[n.length-1]||\"\").match(vt)||[])[1],c=n.slice().reverse().find(u=>!vt.test(u))||\"\",m=c?yt(c,!0):null;if(!a&&!i.ep&&s){const u=e.name.match(/^\\D{0,12}?(\\d{1,3})(?=\\D)\\s*[-._ ]*(.*?)(\\.[a-z0-9]{2,5})$/i);u&&Object.assign(i,{ep:+u[1],season:+s,type:\"series\",named:!1,sub:yt(u[2]+u[3]).title.replace(/^\\d+$/,\"\")})}if(m&&m.named&&!a){const u=Q(m.title).includes(Q(i.title))||Q(i.title).includes(Q(m.title));i.ep&&!i.named?Object.assign(i,{title:m.title,named:!0,year:m.year,imdb:i.imdb||m.imdb}):u&&(m.year||m.imdb)&&Object.assign(i,{title:i.ep?i.title:m.title,year:i.year||m.year,imdb:i.imdb||m.imdb})}return a&&i.type===\"movie\"&&!Bt.test(o)&&Ut.test(o)&&(i.type=\"series\"),a&&vt.test(e.name)?Object.assign(i,{film:!1,seasonFolder:!0}):a?i.film=!!(i.imdb||i.year||i.season||Ut.test(o)&&!Mn.test(i.title)):i.film=!!(i.imdb||i.ep||i.year||i.tags.length||Bt.test(o)||(e.videoMediaMetadata?.durationMillis||0)>36e5),i.label=i.ep?`S${i.season} E${i.ep}`:\"\",i.same=i.film&&!a&&(i.year||i.ep||i.tags.length)?[i.type,Q(i.title),i.ep?\"\":i.year,i.season,i.ep,i.disc].join(\"|\"):\"\",wt.set(t,i),i}const Ne=e=>e.replace(/^\\/\\d+:/,\"\").split(\"/\").slice(1,-1).map(Pe);function W(e){const n=(e.name.match(/\\b(2160|1440|1080|720|480|360)p\\b/i)||[])[1]||(/\\b(4K|UHD)\\b/i.test(e.name)?2160:0),{width:t=0,height:a=0}=e.videoMediaMetadata||{},i=+n||(t?([[3200,2160],[2200,1440],[1700,1080],[1100,720],[800,480]].find(([o])=>Math.max(t,a)>=o)||[0,Math.min(t,a)])[1]:0);return{height:i,label:i>=2160?\"4K\":i?i+\"p\":\"\"}}const nt=e=>Math.round((e.videoMediaMetadata?.durationMillis||0)/6e4),xe=e=>e>=60?`${Math.floor(e/60)}h${e%60?` ${e%60}m`:\"\"}`:e?e+\" min\":\"\";function Re(e,n){const t=new Map;e.forEach((a,i)=>{const o=pe(a,n(a)),s=o.same||\"n\"+i;t.has(s)?t.get(s).files.push(a):t.set(s,{info:o,files:[a]})});for(const a of t.values())a.files.sort((i,o)=>W(o).height-W(i).height||(+o.size||0)-(+i.size||0));return[...t.values()]}function $t(e){const n=e.map(t=>{const a=(t.name.match(/\\b(extended|director'?s[ .]cut|unrated|theatrical|remastered|imax|3d|remux|hdr)\\b/i)||[])[0];return[W(t).label||le(t).toUpperCase(),a&&a.replace(\".\",\" \")].filter(Boolean).join(\" \")});return n.map((t,a)=>n.indexOf(t)!==n.lastIndexOf(t)?`${t} \\xB7 ${Y(e[a].size)}`:t)}const Fe=new Map,kt=\"gdi-match\",xt=e=>[e.type,Q(e.title),e.year].join(\"|\");function Mt(e,n){if(T.movie_info===!1||!e.film)return\"\";const t=N.read(kt)[xt(e)];if(t===\"none\")return\"\";const a=new URLSearchParams(t?{id:t.id,type:t.type}:e.imdb?{id:e.imdb,type:e.type}:{type:e.type,title:e.title,year:e.year});return e.type===\"series\"&&n&&a.set(\"season\",n),a.toString()}let Lt=0;const Vt=[];function je(e,n=0){const t=Mt(e,n);if(!t)return Promise.resolve(null);if(Fe.has(t))return Fe.get(t).promise;const a={};return Fe.set(t,a),a.promise=(async()=>{Lt>=6&&await new Promise(i=>Vt.push(i)),Lt++;try{const i=await fetch(`/${z.drive||0}:movie?${t}`);if(!i.ok)throw new Error(i.status);const o=await i.json();return a.value=o.id?o:null}catch{return Fe.delete(t),null}finally{Lt--,Vt.shift()?.()}})(),a.promise}const fe=(e,n=0)=>Fe.get(Mt(e,n))?.value,Kt=e=>(e||\"\").replace(\"/background/medium/\",\"/background/small/\"),qt=e=>(e||\"\").replace(\"/poster/small/\",\"/poster/medium/\"),Tn=e=>e?.rating?`<span class=\"rating\">${g(\"star\")}${e.rating.toFixed(1)}</span>`:\"\",se=(e,n=\"\")=>e?`<img loading=\"lazy\" decoding=\"async\" referrerpolicy=\"no-referrer\" src=\"${l(e)}\" alt=\"\"${n} onerror=\"this.remove()\">`:\"\";let at=[];function _e(e){const n=e.info?.film?at.push(e)-1:-1,t=e.key?J(e.key):null,a=t&&t.d?Math.min(100,t.t/t.d*100):0,i=!a&&e.key&&N.read(Me)[e.key];return`<a class=\"tile ${e.wide?\"wide\":\"poster\"}\" href=\"${l(e.href)}\" title=\"${l(e.tip||e.title)}\"${n>=0?` data-film=\"${n}\"`:\"\"}${e.key?` data-key=\"${l(e.key)}\"`:\"\"}>\n  <span class=\"tile-media\">${g(e.icon||\"film\")}${se(e.img)}${e.tag?`<b class=\"tile-tag\">${l(e.tag)}</b>`:\"\"}${i?`<span class=\"tile-seen\" title=\"Watched\">${g(\"check\")}</span>`:\"\"}${e.icon===\"folder\"?\"\":`<span class=\"tile-play\">${g(\"play\")}</span>`}${a?`<span class=\"bar\"><i style=\"width:${a.toFixed(1)}%\"></i></span>`:\"\"}</span>\n  <span class=\"tile-body\"><span class=\"tile-name\">${l(e.title)}</span><span class=\"tile-meta\">${l(e.meta||\"\")}</span></span>${e.remove?`<button class=\"tile-x\" type=\"button\" data-remove=\"${l(e.remove)}\" title=\"Remove from this row\" aria-label=\"Remove from this row\">${g(\"x\")}</button>`:\"\"}</a>`}function Wt(e,n,t){if(!t)return;const a=n.wide&&(t.episodes||[]).find(o=>o.n===n.info.ep)?.image,i=n.wide?a||Kt(t.backdrop):t.poster;if(i){const o=new Image;o.alt=\"\",o.decoding=\"async\",o.referrerPolicy=\"no-referrer\",o.onload=()=>{const s=p(\".tile-media\",e);p(\"img\",s)?.remove(),p(\".i\",s).after(o)},o.src=i}n.keepTitle||(p(\".tile-name\",e).textContent=t.title),n.meta||(p(\".tile-meta\",e).innerHTML=[l(t.year),Tn(t)].filter(Boolean).join(\"\"))}const Tt=new IntersectionObserver(e=>e.forEach(n=>{if(!n.isIntersecting)return;Tt.unobserve(n.target);const t=at[n.target.dataset.film];t&&je(t.info,t.season).then(a=>{n.target.isConnected&&Wt(n.target,t,a)})}),{rootMargin:\"400px\"}),Gt=new ResizeObserver(e=>e.forEach(n=>n.target.closest(\".row-section\")?.classList.toggle(\"fits\",n.target.scrollWidth<=n.target.clientWidth+1)));function Be(e){V(\".film-row\",e).forEach(n=>Gt.observe(n)),V(\"[data-film]\",e).forEach(n=>{const t=at[n.dataset.film],a=fe(t.info,t.season);a!==void 0?Wt(n,t,a):Tt.observe(n)})}const it=(e,n,t=\"\")=>n.length?`<section class=\"row-section\"${t?` id=\"${t}\"`:\"\"}><div class=\"row-head\"><h2>${l(e)}</h2><span class=\"row-nav\"><button class=\"btn btn-ghost btn-icon btn-sm\" data-scroll=\"-1\" aria-label=\"Scroll left\">${g(\"left\")}</button><button class=\"btn btn-ghost btn-icon btn-sm\" data-scroll=\"1\" aria-label=\"Scroll right\">${g(\"right\")}</button></span></div><div class=\"film-row\">${n.join(\"\")}</div></section>`:\"\";document.addEventListener(\"click\",e=>{const n=e.target.closest(\"[data-remove]\");if(n){e.preventDefault();const[a,i]=n.dataset.remove.split(`\n`);N.set(a,i);const o=n.closest(\".row-section\");n.closest(\".tile\").remove(),p(\".tile\",o)||o.remove();return}const t=e.target.closest(\"[data-scroll]\");if(t){const a=p(\".film-row\",t.closest(\".row-section\"));a.scrollBy({left:t.dataset.scroll*a.clientWidth*.85,behavior:\"smooth\"})}},!0);function Xt(e){return`<section class=\"hero-film${e.backdrop?\" has-art\":\"\"}\">\n  ${e.backdrop?`<div class=\"hero-art\">${se(e.backdrop)}</div>`:\"\"}\n  ${e.crumbs||\"\"}\n  <div class=\"hero-main${e.wide?\" wide\":\"\"}\">\n    ${e.art}\n    <div class=\"hero-text\">\n      <h1>${l(e.title)}</h1>\n      ${e.sub?`<p class=\"hero-sub\">${l(e.sub)}</p>`:\"\"}\n      <p class=\"hero-facts\">${e.facts.filter(Boolean).join(\"\")}</p>\n      ${e.genres?.length?`<p class=\"hero-genres\">${e.genres.map(l).join(\" \\xB7 \")}</p>`:\"\"}\n      ${e.plot?`<p class=\"hero-plot\">${l(e.plot)}</p>`:\"\"}\n      ${e.actions||\"\"}\n    </div>\n  </div>\n</section>`}const Yt=e=>e?`<a class=\"imdb\" href=\"https://www.imdb.com/title/${l(e.id)}/\" target=\"_blank\" rel=\"noopener noreferrer\" title=\"Open on IMDb\">${e.rating?g(\"star\")+e.rating.toFixed(1):\"\"}<b>IMDb</b></a>`:\"\",Ue=e=>e?`<span>${l(e)}</span>`:\"\";function Qt(e,n=\"\"){const t=document.createElement(\"dialog\");return t.className=\"modal \"+n,t.innerHTML=`<button class=\"btn btn-ghost btn-icon modal-x\" type=\"button\" aria-label=\"Close\">${g(\"x\")}</button>${e}`,t.addEventListener(\"click\",a=>{(a.target===t||a.target.closest(\".modal-x\"))&&t.close()}),t.addEventListener(\"close\",()=>t.remove()),document.body.appendChild(t),t.showModal(),t}const N={read(e){try{return JSON.parse(localStorage.getItem(e))||{}}catch{return{}}},set(e,n,t,a=300){const i=N.read(e);delete i[n],t&&(i[n]=t),Object.keys(i).slice(0,-a).forEach(o=>delete i[o]);try{localStorage.setItem(e,JSON.stringify(i))}catch{}}},ne=\"gdi-pos\",Me=\"gdi-seen\",Ve=\"gdi-list\";function J(e){const n=N.read(ne)[e];return typeof n==\"number\"?{t:n,d:0,w:0}:n||null}function En(e,n,t,a){t&&n>t-Math.max(10,t*.04)?(N.set(ne,e),N.set(Me,e,Date.now(),1e3)):(n>5||J(e)?.t!==0)&&N.set(ne,e,n>5&&t?{...J(e),...a,t:Math.floor(n),d:Math.floor(t),w:Date.now()}:null,100)}const Jt=e=>e+(e.includes(\"?\")?\"&\":\"?\")+\"a=view\",Z=e=>e.replace(/[?&]a=view.*$/,\"\");function Sn(e){const n=e.split(\"?\")[0];return pe({name:Pe(n.split(\"/\").pop())},Ne(n))}function Zt(e){if(T.home_rows===!1)return\"\";const n=a=>Object.entries(N.read(a)).filter(([i,o])=>typeof o==\"object\"&&(e===null||i.startsWith(`/${e}:`))).sort((i,o)=>o[1].w-i[1].w).slice(0,20),t=(a,i)=>([o,s])=>{const c=o.startsWith(\"/fallback\")?null:Sn(o),m=s.d?Math.max(1,Math.round((s.d-s.t)/60)):0;return _e({href:Jt(o)+(i?\"&play=1\":\"\"),key:o,info:c,season:i?c?.season:0,wide:i,img:s.i,title:s.n||c?.title||\"Video\",meta:i?[s.s||c?.label,m?xe(m)+\" left\":\"Up next\"].filter(Boolean).join(\" \\xB7 \"):s.s,remove:a+`\n`+o})};return it(\"Continue watching\",T.disable_player?[]:n(ne).map(t(ne,!0)))+it(\"My list\",n(Ve).map(t(Ve,!1)))}const oe=()=>p(\"#content\");function en(){if(te.length===1)return q(\"/0:/\",!0);ie(\"\"),oe().innerHTML=`\n<section class=\"hero\">\n  <h1>${l(B.siteName)}</h1>\n  <p class=\"muted\">${Ee(te.length,\"drive\")} available</p>\n</section>\n<div class=\"drive-grid\">${te.map((e,n)=>`\n  <a class=\"drive-card\" href=\"/${n}:/\">\n    <span class=\"drive-card-icon\">${g(\"drive\")}</span>\n    <span class=\"drive-card-name\">${l(e)}</span>\n    ${g(\"right\",\"chev\")}\n  </a>`).join(\"\")}\n</div>${Zt(null)}`,Be(oe())}function Et(e){const n=R.sort;return`\n${e}\n<div id=\"hero\"></div>\n<div id=\"rows\"></div>\n<div id=\"head-md\" class=\"markdown card\" hidden></div>\n<div class=\"toolbar\">\n  <div class=\"filter\">${g(\"search\",\"sm\")}<input id=\"filter\" type=\"search\" placeholder=\"Filter this folder\" autocomplete=\"off\"></div>\n  <div class=\"toolbar-right\">\n    <span class=\"muted count\" id=\"count\"></span>\n    <label class=\"select\" title=\"Sort\">${g(\"sort\",\"sm\")}\n      <select id=\"sort\">\n        ${[[\"name\",1,\"Name A\\u2013Z\"],[\"name\",-1,\"Name Z\\u2013A\"],[\"date\",-1,\"Newest\"],[\"date\",1,\"Oldest\"],[\"size\",-1,\"Largest\"],[\"size\",1,\"Smallest\"]].map(([t,a,i])=>`<option value=\"${t}:${a}\"${n.by===t&&n.dir===a?\" selected\":\"\"}>${i}</option>`).join(\"\")}\n      </select>\n    </label>\n    <div class=\"segmented\" role=\"group\" aria-label=\"View\">\n      <button class=\"btn btn-ghost btn-icon\" data-view=\"poster\" title=\"Posters\" hidden>${g(\"posters\")}</button>\n      <button class=\"btn btn-ghost btn-icon\" data-view=\"grid\" title=\"Grid view\">${g(\"grid\")}</button>\n      <button class=\"btn btn-ghost btn-icon\" data-view=\"list\" title=\"List view\">${g(\"list\")}</button>\n    </div>\n  </div>\n</div>\n<div class=\"listing ${R.view}\" id=\"listing\">\n  <div class=\"list-head\">\n    ${T.allow_selecting_files?'<input type=\"checkbox\" id=\"select-all\" class=\"check\" aria-label=\"Select all\">':\"<span></span>\"}\n    ${[[\"name\",\"Name\",!0,\"\"],[\"size\",\"Size\",T.display_size,\"col-size\"],[\"date\",\"Modified\",T.display_time,\"col-date\"]].map(([t,a,i,o])=>i?`<button type=\"button\" class=\"${o}\" data-sort=\"${t}\">${a}${g(\"down\",\"sm\")}</button>`:`<span class=\"${o}\"></span>`).join(\"\")}<span></span>\n  </div>\n  <div id=\"items\">${bt(8)}</div>\n  <div id=\"sentinel\"></div>\n</div>\n<div id=\"readme-md\" class=\"markdown card\" hidden></div>`}function St(e){const n=O,t=e.cached||{items:[],next:null,index:0,done:!1};let a=!1,i=\"\",o=null,s=R.view;const c=e.segs||(()=>[]),m=p(\"#items\"),u=p(\"#listing\");function y(){const{by:r,dir:v}=R.sort,E=t.items.filter(k=>!i||k.name.toLowerCase().includes(i)),f=E.filter(k=>k.mimeType===F),h=E.filter(k=>k.mimeType!==F),A=(k,H)=>r===\"size\"?v*((+k.size||0)-(+H.size||0)):r===\"date\"?v*(new Date(k.modifiedTime||0)-new Date(H.modifiedTime||0)):v*k.name.localeCompare(H.name,void 0,{numeric:!0,sensitivity:\"base\"});return f.sort(r===\"size\"?(k,H)=>k.name.localeCompare(H.name,void 0,{numeric:!0}):A),h.sort(A),f.concat(h)}function M(){const r=t.items.filter(h=>h.mimeType===F||!/\\.(srt|vtt|ass|ssa|sub|idx|nfo|txt|md|jpe?g|png|webp)$/i.test(h.name));if(!r.length)return null;const v=r.map(h=>pe(h,c(h))),E=c(r[0]);if(v.filter(h=>h.seasonFolder).length>=r.length*.6)return E.length?{kind:\"show\",info:{...pe({name:E[E.length-1],mimeType:F},E.slice(0,-1)),film:!0,type:\"series\"},season:0}:null;if(v.filter(h=>h.film).length<r.length*.6)return null;const f=v.filter(h=>h.ep);return!e.mixed&&f.length>r.length*.7&&new Set(f.map(h=>Q(h.title)+h.season)).size===1?{kind:\"season\",info:f[0],season:f[0].season}:{kind:\"films\"}}function $(r,v){const E=r.mimeType===F,f=e.hrefFor(r),h=r.link?re(r.link):\"\",A=Ae[r.mimeType],k=T.allow_selecting_files&&!E&&h,H=k&&de.has(h),L=!E&&T.display_size?Y(r.size):\"\",P=T.display_time?Ye(r.modifiedTime):\"\",ee=E?\"\":`\n        <button class=\"btn btn-ghost btn-icon act\" data-act=\"copy\" title=\"Copy link\">${g(\"link\")}</button>\n        ${T.display_download?A?`<a class=\"btn btn-ghost btn-icon act\" href=\"${l(h)}&fmt=${A.formats[0]}\" title=\"Export as ${A.formats[0].toUpperCase()}\" download>${g(\"download\")}</a>`:`<a class=\"btn btn-ghost btn-icon act\" href=\"${l(h)}\" title=\"Download\" download>${g(\"download\")}</a>`:\"\"}`,Le=f?`href=\"${l(f)}\"`:'href=\"#\" data-open=\"1\"',ct=k?`<input type=\"checkbox\" class=\"check row-check\" data-link=\"${l(h)}\"${H?\" checked\":\"\"} aria-label=\"Select ${l(r.name)}\">`:'<span class=\"check-gap\"></span>',ve=ce(r),Te=ve===\"image\"||ve===\"video\"?se(G(r)):\"\";return s!==\"list\"?`<div class=\"item tile${E?\" folder\":\"\"}${H?\" selected\":\"\"}\" data-idx=\"${v}\">\n  <a class=\"tile-media t-${ve}\" ${Le}>${mt(r)}${Te}${ve===\"video\"&&Te?`<span class=\"tile-play\">${g(\"play\")}</span>`:\"\"}</a>\n  <div class=\"tile-body\">\n    ${k?ct:\"\"}\n    <a class=\"tile-name\" ${Le} title=\"${l(r.name)}\">${l(r.name)}</a>\n    <div class=\"tile-meta\">${l([L,P].filter(Boolean).join(\" \\xB7 \"))}</div>\n  </div>\n  <div class=\"tile-acts\">${ee}</div>\n</div>`:`<div class=\"item row${H?\" selected\":\"\"}\" data-idx=\"${v}\">\n  ${ct}\n  <a class=\"row-name\" ${Le} title=\"${l(r.name)}\"><i class=\"row-icon${Te?\" pic\":\"\"}\">${mt(r)}${Te}</i><span>${l(r.name)}</span></a>\n  <span class=\"col-size muted\">${l(L)}</span>\n  <span class=\"col-date muted\">${l(P)}</span>\n  <span class=\"row-acts\">${ee}</span>\n</div>`}function w(){const r=new Map(b.map((L,P)=>[L,P])),v=L=>L.mimeType===F?pe(L,c(L)).film||pe(L,c(L)).seasonFolder:ce(L)===\"video\",E=b.filter(L=>L.mimeType===F&&!v(L)),f=b.filter(L=>L.mimeType!==F&&!v(L)),h=b.filter(L=>L.mimeType===F&&v(L));let A=Re(b.filter(L=>L.mimeType!==F&&v(L)),c),k;o.kind===\"season\"?(R.sort.by===\"name\"&&(A=A.sort((L,P)=>R.sort.dir*(L.info.ep-P.info.ep))),k=`<div class=\"episodes\">${A.map(L=>sn(L,e.hrefFor(L.files[0]),fe(o.info,o.season))).join(\"\")}</div>`):k='<div class=\"posters\">'+h.map(L=>{const P=pe(L,c(L));return P.seasonFolder?_e({href:e.hrefFor(L),title:L.name,keepTitle:!0,info:{...o.info,film:o.kind===\"show\"},icon:\"folder\",meta:\" \"}):_e({href:e.hrefFor(L),title:P.title,keepTitle:!!P.season,info:P,tip:L.name,icon:\"folder\",meta:P.season?\"Season \"+P.season:\"\"})}).join(\"\")+A.map(({info:L,files:[P,...ee]})=>_e({href:e.hrefFor(P)||\"#\",key:Z(e.hrefFor(P)||\"\"),info:L,tip:P.name,img:G(P),title:L.film?L.title:P.name,tag:[W(P).label,ee.length?`${ee.length+1} versions`:\"\"].filter(Boolean).join(\" \\xB7 \"),meta:L.ep?L.label:\"\"})).join(\"\")+\"</div>\";const H=L=>L.map(P=>$(P,r.get(P))).join(\"\");return E.length&&(k=`<div class=\"folder-grid\">${H(E)}</div>`+k),f.length&&(s=\"list\",k+=`<h2 class=\"other-files\">Other files</h2>${H(f)}`,s=\"poster\"),k}function j(){const r=p(\"#hero\");if(s!==\"poster\"||!o?.info){r.innerHTML=\"\";return}const v=Mt(o.info,o.season);if(r.dataset.for===v&&r.innerHTML)return;const E=h=>{if(n!==O||s!==\"poster\")return;if(!h){r.innerHTML=\"\";return}r.dataset.for=v;const A=o.kind===\"season\"?Re(t.items.filter(P=>ce(P)===\"video\"),c).sort((P,ee)=>P.info.ep-ee.info.ep):[],k=N.read(Me),H=A.map(P=>Z(e.hrefFor(P.files[0]))),L=Math.max(0,H.findIndex(P=>J(P))>=0?H.findIndex(P=>J(P)):H.findIndex(P=>!k[P]));r.innerHTML=Xt({backdrop:h.backdrop,title:h.title,sub:o.kind===\"season\"?\"Season \"+o.season:\"\",art:`<div class=\"hero-poster\">${g(\"film\")}${se(qt(h.poster))}</div>`,facts:[Yt(h),Ue(h.year),Ue(xe(h.runtime)),Ue(A.length?Ee(A.length,\"episode\"):\"\")],genres:h.genres,plot:h.plot,actions:`<div class=\"film-actions\">${A.length&&!T.disable_player?`<a class=\"btn btn-primary play\" href=\"${l(Jt(H[L])+\"&play=1\")}\">${g(\"play\")}${J(H[L])?\"Resume\":\"Play\"} E${A[L].info.ep}</a>`:\"\"}${h.trailer?`<button class=\"btn\" type=\"button\" data-trailer=\"${l(h.trailer)}\">${g(\"film\")}Trailer</button>`:\"\"}</div>`}),o.kind===\"season\"&&_()},f=fe(o.info,o.season);f!==void 0?E(f):je(o.info,o.season).then(E)}let b=[];function d(){n===O&&(o=M(),s=o?R.media:R.view,[\"list\",\"grid\"].concat(o?\"poster\":[]).includes(s)||(s=o?\"poster\":\"list\"),u.className=\"listing \"+s,V(\"[data-view]\").forEach(r=>{r.classList.toggle(\"active\",r.dataset.view===s),r.dataset.view===\"poster\"&&(r.hidden=!o)}),V(\"[data-sort]\").forEach(r=>{r.classList.toggle(\"on\",R.sort.by===r.dataset.sort),r.classList.toggle(\"up\",R.sort.dir>0)}),_(),j())}function _(){b=y(),!t.items.length&&t.done?m.innerHTML=e.emptyHtml||ue(\"folder\",\"This folder is empty\"):!b.length&&i?m.innerHTML=ue(\"search\",\"No matches\",`Nothing here matches \\u201C${i}\\u201D.`):(m.innerHTML=(s===\"poster\"?w():b.map($).join(\"\"))+(t.done?\"\":bt(2)),Be(m));const r=t.items.filter(h=>h.mimeType===F).length,v=t.items.length-r,E=t.items.reduce((h,A)=>h+(+A.size||0),0),f=[];r&&f.push(Ee(r,\"folder\")),v&&f.push(Ee(v,\"file\")),T.display_size&&E&&f.push(Y(E)),p(\"#count\").textContent=f.join(\" \\xB7 \")+(t.done?\"\":\" \\u2026\"),et()}async function C(){if(!(a||t.done||n!==O)){a=!0,ke(!0);try{const r=await e.fetchPage(t.next,t.index);if(n!==O)return;if(r?.error?.code===401){t.done=!0,e.onPassword?.(r.error.lock);return}const v=r?.data?.files||[];t.items.push(...v),t.next=r.nextPageToken||null,t.index=(r.curPageIndex||0)+1,t.done=!t.next,e.cacheKey&&Qe.set(e.cacheKey,{...t,items:t.items.slice(),t:Date.now()}),d(),t.done&&e.onDone?.(t.items)}catch(r){if(n!==O)return;t.items.length?$e(r.message,\"error\"):m.innerHTML=Se(r),t.done=!0}finally{a=!1,ke(!1)}!t.done&&n===O&&I(p(\"#sentinel\"))&&C()}}function I(r){return r?r.getBoundingClientRect().top<innerHeight+600:!1}const x=new IntersectionObserver(r=>{r.some(v=>v.isIntersecting)&&C()},{rootMargin:\"600px\"});x.observe(p(\"#sentinel\"));const D=()=>{n!==O&&x.disconnect()};window.addEventListener(\"popstate\",D,{once:!0}),p(\"#filter\").addEventListener(\"input\",r=>{i=r.target.value.trim().toLowerCase(),_()}),p(\"#sort\").addEventListener(\"change\",r=>{const[v,E]=r.target.value.split(\":\");R.sort={by:v,dir:+E},d()}),V(\"[data-sort]\").forEach(r=>r.addEventListener(\"click\",()=>{const{by:v,dir:E}=R.sort;R.sort={by:r.dataset.sort,dir:v===r.dataset.sort?-E:v===\"name\"?-1:1},p(\"#sort\").value=`${R.sort.by}:${R.sort.dir}`,d()})),V(\"[data-view]\").forEach(r=>r.addEventListener(\"click\",()=>{o?R.media=r.dataset.view:R.view=r.dataset.view,d()})),u.addEventListener(\"change\",r=>{if(r.target.id===\"select-all\")V(\".row-check\",u).forEach(v=>{v.checked=r.target.checked,v.closest(\".item\").classList.toggle(\"selected\",v.checked),v.checked?de.set(v.dataset.link,v.dataset.link):de.delete(v.dataset.link)}),et();else if(r.target.classList.contains(\"row-check\")){const v=r.target;v.closest(\".item\").classList.toggle(\"selected\",v.checked),v.checked?de.set(v.dataset.link,v.dataset.link):de.delete(v.dataset.link),et()}}),u.addEventListener(\"click\",r=>{const v=r.target.closest(\".item\");if(!v)return;const E=b[+v.dataset.idx];if(!E)return;if(r.target.closest(\"[data-act]\")?.dataset.act===\"copy\"){r.preventDefault(),ye(re(E.link));return}r.target.closest(\"[data-open]\")&&e.onOpen&&(r.preventDefault(),e.onOpen(E))}),t.items.length&&(d(),t.done&&e.onDone?.(t.items)),C()}async function tn(e,n){await Promise.all([K(\"https://cdn.jsdelivr.net/npm/marked@13.0.3/marked.min.js\"),K(\"https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js\")]),e.innerHTML=window.DOMPurify.sanitize(window.marked.parse(n)),e.hidden=!1}function nn(e){const n=O,t=i=>e.find(o=>o.name.toLowerCase()===i&&o.link),a=[];if(T.render_head_md){const i=t(\"head.md\");i&&a.push([i,\"#head-md\"])}if(T.render_readme_md){const i=t(\"readme.md\");i&&a.push([i,\"#readme-md\"])}a.forEach(async([i,o])=>{try{const s=\"gdi-md:\"+i.name+i.modifiedTime+i.size;let c=sessionStorage.getItem(s);if(c===null){const m=await fetch(dt(i.link));if(!m.ok)return;c=await m.text();try{sessionStorage.setItem(s,c)}catch{}}n===O&&await tn(p(o),c)}catch{}})}function jn(){const e=z;if(e.fallback){ie(\"Shared folder\"),oe().innerHTML=Et(tt([{label:\"Home\",href:\"/\",icon:\"home\"},{label:\"Shared folder\"}]));const i=Oe(e.id);St({fetchPage:(o,s)=>we(\"/0:fallback\",{id:e.id,type:\"folder\",page_token:o,page_index:s,password:sessionStorage.getItem(i)||\"\"}),onPassword:()=>jt(p(\"#items\"),i),hrefFor:o=>`/fallback?id=${encodeURIComponent(o.id)}${o.mimeType===F?\"\":\"&a=view\"}`,cacheKey:\"fb:\"+e.id,cached:Ke(\"fb:\"+e.id),onDone:nn});return}const n=e.path.split(\"/\").filter(Boolean);ie(n.length?Pe(n[n.length-1]):te[e.drive]),oe().innerHTML=Et(gt(e.drive,e.path,!1));const t=location.pathname,a=Ne(e.path);e.path===\"/\"&&_n(e.drive),St({fetchPage:(i,o)=>we(t,{page_token:i,page_index:o,password:ut(t)}),hrefFor:i=>t+encodeURIComponent(i.name)+(i.mimeType===F?\"/\":\"?a=view\"),segs:()=>a,cacheKey:\"p:\"+t,cached:Ke(\"p:\"+t),onDone:nn,onPassword:i=>jt(p(\"#items\"),Oe(`/${e.drive}:${i||e.path}`))})}async function _n(e){if(T.home_rows===!1)return;const n=O,t=p(\"#rows\");t.innerHTML=Zt(e),Be(t);const a=\"recent:\"+e;let i=Ke(a)?.items;if(!i){const s=await we(`/${e}:recent`,{},1).catch(()=>null);i=s?.files||[],s&&Qe.set(a,{items:i,done:!0,t:Date.now()})}if(n!==O)return;const o=new Map;Re(i,s=>Ne(s.path)).forEach(s=>{const c=s.info.ep?Q(s.info.title):s;o.has(c)||o.set(c,s)}),!(o.size<3)&&(t.insertAdjacentHTML(\"beforeend\",it(\"Recently added\",[...o.values()].map(({info:s,files:[c]})=>_e({href:c.path+\"?a=view\",key:c.path,info:s,img:G(c),title:s.film?s.title:c.name.replace(/\\.[^.]+$/,\"\"),tip:c.name,tag:W(c).label,meta:s.label})))),Be(t))}function Ke(e){const n=Qe.get(e);return!n||Date.now()-n.t>300*1e3?null:{items:n.items.slice(),next:n.next,index:n.index,done:n.done}}function jt(e,n){const t=sessionStorage.getItem(n)!==null;sessionStorage.removeItem(n),e.innerHTML=`<form class=\"password-form\" id=\"pw-form\">${g(\"lock\")}<h3>${t?\"Wrong password, try again\":\"This folder is password protected\"}</h3>\n      <input type=\"password\" class=\"input\" id=\"pw\" placeholder=\"Password\" autofocus required>\n      <button class=\"btn btn-primary\">Unlock</button></form>`,p(\"#pw-form\").addEventListener(\"submit\",a=>{a.preventDefault(),sessionStorage.setItem(n,p(\"#pw\").value),Ie()})}function Cn(){const e=z;ie(\"Search: \"+e.q),oe().innerHTML=Et(`<div class=\"page-head\"><h1>Results for \\u201C${l(e.q)}\\u201D</h1><p class=\"muted\">in ${l(te[e.drive]||\"Drive\")}</p></div>`),p(\"#filter\").placeholder=\"Filter results\",St({fetchPage:(n,t)=>we(`/${e.drive}:search`,{q:e.q,page_token:n,page_index:t}),hrefFor:n=>n.path?n.path+(n.mimeType===F?\"\":\"?a=view\"):null,onOpen:Hn,segs:n=>Ne((n.path||\"/\").replace(/\\/$/,\"\")),mixed:!0,emptyHtml:ue(\"search\",\"No results\",`Nothing matched \\u201C${e.q}\\u201D. Try fewer or different words.`)})}async function Hn(e){const n=e.mimeType===F,t=`/fallback?id=${encodeURIComponent(e.id)}${n?\"\":\"&a=view\"}`;ke(!0);try{const a=await fetch(`/${e.rootIdx>=0?e.rootIdx:z.drive}:id2path`,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({id:e.id})}),i=await a.json().catch(()=>({}));if(a.ok&&i.path)return q(i.path+(n?\"\":\"?a=view\"))}catch{}finally{ke(!1)}q(t)}const me=e=>{const n=Math.floor(e/3600),t=Math.floor(e/60)%60,a=String(Math.floor(e%60)).padStart(2,\"0\");return n?`${n}:${String(t).padStart(2,\"0\")}:${a}`:`${t}:${a}`},G=(e,n)=>e.hasThumbnail&&e.link?Ot(e.link)+\"&thumb=\"+(n?2:1):\"\";let he=null;async function Dn(){const e=z,n=O,t=location.pathname+(e.fallback?\"?id=\"+e.id:\"\");if(he?.key===t&&Date.now()-he.t<600*1e3)return ie(he.file.name),Ct(he.file,n);const a=e.fallback?\"\":Pe(e.path.split(\"/\").pop()),i=e.fallback?null:Ke(\"p:\"+location.pathname.replace(/[^/]*$/,\"\"))?.items.find(s=>s.name===a&&s.link);if(i)return he={key:t,file:i,t:Date.now()},ie(a),Ct(i,n);ie(a||\"File\"),oe().innerHTML=`${_t()}\n<section class=\"viewer card\"><div class=\"viewer-head\">${bt(1)}</div><div class=\"viewer-body\"><div class=\"spinner\"></div></div></section>`,ke(!0);let o;try{o=e.fallback?await we(\"/0:fallback\",{id:e.id,password:sessionStorage.getItem(Oe(e.id))||\"\"}):await we(location.pathname,{password:ut(location.pathname)})}catch(s){n===O&&(p(\".viewer\").outerHTML=`<section class=\"card\">${Se(s)}</section>`);return}finally{ke(!1)}if(n===O){if(o.error?.code===401)return jt(p(\".viewer\"),Oe(e.fallback?e.id:`/${e.drive}:${o.error.lock}`));if(o.mimeType===F)return q(location.pathname+\"/\",!0);ie(o.name),he={key:t,file:o,t:Date.now()},Ct(o,n)}}const _t=()=>{const e=Je();return e.fallback?tt([{label:\"Home\",href:\"/\",icon:\"home\"},{label:\"File\"}]):gt(e.drive,e.path,!0)};function Ct(e,n){const t=ce(e)===\"video\";if(t&&z.play&&!T.disable_player)return Bn(e,n);if(t)return Nn(e,n);oe().innerHTML=_t()+'<section class=\"viewer\"></section>',Un(e,n)}const In=(e=>/android/i.test(e)?\"android\":/iphone|ipad|ipod/i.test(e)||/macintosh/i.test(e)&&navigator.maxTouchPoints>1?\"ios\":/macintosh/i.test(e)?\"mac\":/windows/i.test(e)?\"windows\":\"linux\")(navigator.userAgent);function Pn(e,n,t){const a=encodeURIComponent(e),i=encodeURIComponent(n),o=y=>e.replace(/^(https?):\\/\\/(.*)$/,(M,$,w)=>`intent://${w}#Intent;scheme=${$};${y}S.title=${i};end`),s=y=>o(`action=android.intent.action.VIEW;type=${t}/*;${y?`package=${y};`:\"\"}`),c={label:\"VLC\",note:\"Playlist file\",file:\"xspf\"},m={label:\"mpv\",note:\"Needs mpv-handler\",href:\"mpv-handler://play/\"+btoa(e).replace(/\\+/g,\"-\").replace(/\\//g,\"_\").replace(/=+$/,\"\")},u={label:\"Other player\",note:\"Playlist file\",file:\"m3u8\"};return{android:[{label:\"VLC\",href:s(\"org.videolan.vlc\")},{label:\"MX Player\",href:s(\"com.mxtech.videoplayer.ad\")},{label:\"MX Player Pro\",href:s(\"com.mxtech.videoplayer.pro\")},{label:\"mpv\",href:s(\"is.xyz.mpv\")},{label:\"1DM\",href:o(\"component=idm.internet.download.manager/idm.internet.download.manager.Downloader;\")},{label:\"Other app\",href:s(\"\")}],ios:[{label:\"VLC\",href:\"vlc-x-callback://x-callback-url/stream?url=\"+a},{label:\"Infuse\",href:`infuse://x-callback-url/play?url=${a}&filename=${i}`},{label:\"nPlayer\",href:\"nplayer-\"+e}],mac:[c,{label:\"IINA\",href:\"iina://weblink?url=\"+a},m,u],windows:[c,{label:\"PotPlayer\",href:\"potplayer:\"+e},m,u],linux:[c,m,u]}[In]}const an=(e,n,t)=>`<div class=\"menu\"><button class=\"btn\" type=\"button\" data-menu>${g(\"external\")}Open in${g(\"down\",\"sm\")}</button>\n          <div class=\"menu-pop${t?\" right\":\"\"}\">${Pn(n,e.name,ce(e)===\"audio\"?\"audio\":\"video\").map(a=>{const i=`<span>${l(a.label)}</span>${a.note?`<small>${l(a.note)}</small>`:\"\"}`;return a.file?`<button class=\"menu-item\" type=\"button\" data-playlist=\"${a.file}\" data-url=\"${l(n)}\" data-name=\"${l(e.name)}\">${i}</button>`:`<a class=\"menu-item\" href=\"${l(a.href)}\" data-native data-app=\"${l(a.label)}\">${i}</a>`}).join(\"\")}\n          <hr class=\"menu-sep\"><button class=\"menu-item\" type=\"button\" data-stream=\"${l(n)}\"><span>Copy stream link</span></button></div></div>`;function zn(e,n,t){const a=t.replace(/[\\r\\n]+/g,\" \"),i=e===\"xspf\"?`<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<playlist version=\"1\" xmlns=\"http://xspf.org/ns/0/\"><trackList><track><location>${l(n)}</location><title>${l(a)}</title></track></trackList></playlist>\n`:`#EXTM3U\n#EXTINF:-1,${a}\n${n}\n`,o=document.createElement(\"a\");o.href=URL.createObjectURL(new Blob([i],{type:e===\"xspf\"?\"application/xspf+xml\":\"application/vnd.apple.mpegurl\"})),o.download=`${a.replace(/\\.[^.]+$/,\"\")}.${e}`,o.click(),setTimeout(()=>URL.revokeObjectURL(o.href),6e4),$e(`Open the downloaded file to play it${e===\"xspf\"?\" in VLC\":\"\"}`,\"ok\",5e3)}function An(e){const n=new AbortController,t=()=>{clearTimeout(a),n.abort()},a=setTimeout(()=>{n.abort(),document.hasFocus()&&$e(`Nothing opened? ${e} may not be installed here`,\"error\",5e3)},2500);window.addEventListener(\"blur\",t,{signal:n.signal}),document.addEventListener(\"visibilitychange\",t,{signal:n.signal})}document.addEventListener(\"click\",e=>{const n=e.target.closest?.(\"[data-playlist], [data-app], [data-stream]\");if(!n)return;const{playlist:t,url:a,name:i,app:o,stream:s}=n.dataset;t?zn(t,a,i):s?ye(s,\"Stream link copied\"):An(o)});const Ce=()=>location.pathname+(z.fallback?`?id=${encodeURIComponent(z.id)}&a=view`:\"?a=view\"),On=new Intl.DateTimeFormat(void 0,{hour:\"numeric\",minute:\"2-digit\"}),qe=()=>z.fallback?[]:Ne(location.pathname);function sn(e,n,t,a){const i=e.files[0],o=(t?.episodes||[]).find(y=>y.n===e.info.ep)||{},s=Z(n||\"\"),c=J(s),m=N.read(Me)[s],u=nt(i)||t?.runtime;return`<a class=\"ep${a?\" current\":\"\"}\" href=\"${l(n)}\" title=\"${l(i.name)}\">\n  <span class=\"tile-media\">${g(\"film\")}${se(o.image||G(i))}<span class=\"tile-play\">${g(\"play\")}</span>${c?.d?`<span class=\"bar\"><i style=\"width:${(c.t/c.d*100).toFixed(1)}%\"></i></span>`:m?`<span class=\"tile-seen\" title=\"Watched\">${g(\"check\")}</span>`:\"\"}</span>\n  <span class=\"ep-text\"><b>${e.info.ep}. ${l(o.title||e.info.sub||\"Episode \"+e.info.ep)}</b><span class=\"muted\">${l([xe(u),e.files.map(y=>W(y).label).filter(Boolean).join(\", \"),T.display_size?Y(i.size):\"\"].filter(Boolean).join(\" \\xB7 \"))}</span>${o.plot?`<span class=\"ep-plot\">${l(o.plot)}</span>`:\"\"}</span></a>`}function Nn(e,n){const t=pe(e,qe()),a=!T.disable_player,i=re(e.link),o=lt(),s={d:fe(t,t.season),versions:[e],groups:[],subs:[]};oe().innerHTML='<div class=\"film\"><div id=\"film-top\"></div><div id=\"film-eps\"></div><div id=\"film-info\"></div><div id=\"film-more\"></div></div>';const c=p(\".film\");function m(){const $=s.d||{},w=t.ep&&($.episodes||[]).find(h=>h.n===t.ep),j=a&&U.remember_position!==!1?on(s.versions,o):null,b=nt(e)||(t.ep?0:$.runtime)||$.runtime||Math.round((j?.d||0)/60),d=b&&j?Math.max(1,b-Math.round(j.t/60)):b,_=l(Ce()+\"&play=1\"),C=T.poster||G(e,!0),I=!$.poster&&(s.d!==void 0||!C),x=`${g(\"film\")}${se(I?C:qt($.poster))}`,D=N.read(Me)[o],r=N.read(Ve)[o],v=$t(s.versions),E=(U.player||\"movi\")!==\"movi\"&&/^(mkv|avi|wmv|flv|rmvb?|asf)$/.test(le(e)),f=[...new Set([W(e).label,...t.tags.filter(h=>!/^\\d+p$|^4k$|^uhd$/i.test(h))].filter(Boolean))];p(\"#film-top\").innerHTML=Xt({crumbs:z.fallback?tt([{label:\"Home\",href:\"/\",icon:\"home\"},{label:t.title}]):gt(z.drive,z.path,!0),backdrop:$.backdrop,wide:I,title:$.title||t.title,art:a?`<a class=\"hero-poster${s.d===void 0?\" loading\":\"\"}\" href=\"${_}\" aria-label=\"Play\">${x}<span class=\"film-play\">${g(\"play\")}</span></a>`:`<div class=\"hero-poster\">${x}</div>`,sub:t.ep?[t.label,w?.title||t.sub].filter(Boolean).join(\" \\xB7 \"):\"\",facts:[Yt(s.d),Ue(t.ep&&w?.date?Ye(w.date):$.year||t.year),Ue(xe(b)),...f.map(h=>`<b class=\"tag\">${l(h)}</b>`),a&&d?`<span title=\"If you start now\">Ends at ${l(On.format(Date.now()+d*6e4))}</span>`:\"\"],genres:$.genres,plot:w?.plot||$.plot,actions:`${s.versions.length>1?`<div class=\"versions\" role=\"group\" aria-label=\"Quality\"><span>Quality</span>${s.versions.map((h,A)=>`<a class=\"chip${h.name===e.name?\" on\":\"\"}\" href=\"${l(h.href)}\" data-version title=\"${l(h.name)}\">${l(v[A])}${T.display_size&&!v[A].includes(\"\\xB7\")?`<small>${l(Y(h.size))}</small>`:\"\"}</a>`).join(\"\")}</div>`:\"\"}\n      <div class=\"film-actions\">\n        ${a?`<a class=\"btn btn-primary play\" href=\"${_}\">${g(\"play\")}${j?\"Resume\":\"Play\"}</a>`:\"\"}\n        ${$.trailer?`<button class=\"btn\" type=\"button\" data-trailer=\"${l($.trailer)}\">${g(\"film\")}Trailer</button>`:\"\"}\n        ${T.disable_video_download?\"\":`<a class=\"btn\" href=\"${l(i)}\" download>${g(\"download\")}Download</a>${an(e,i)}`}\n        ${z.fallback||T.home_rows===!1?\"\":`<button class=\"btn btn-icon toggle${r?\" on\":\"\"}\" type=\"button\" data-do=\"list\" title=\"${r?\"Remove from My list\":\"Add to My list\"}\" aria-pressed=\"${!!r}\">${g(\"bookmark\")}</button>`}\n        <button class=\"btn btn-icon toggle${D?\" on\":\"\"}\" type=\"button\" data-do=\"seen\" title=\"${D?\"Mark as not watched\":\"Mark as watched\"}\" aria-pressed=\"${!!D}\">${g(\"check\")}</button>\n        <div class=\"menu\"><button class=\"btn btn-icon\" type=\"button\" data-menu title=\"More\" aria-label=\"More\">${g(\"more\")}</button><div class=\"menu-pop right\">\n          ${j?`<button class=\"menu-item\" type=\"button\" data-do=\"restart\">${g(\"restart\")}Play from the beginning</button>`:\"\"}\n          ${T.disable_video_download?\"\":`<button class=\"menu-item\" type=\"button\" data-do=\"copy\">${g(\"link\")}Copy download link</button>`}\n          <button class=\"menu-item\" type=\"button\" data-do=\"share\">${g(\"copy\")}Copy page link</button>\n          ${T.movie_info!==!1&&!z.fallback?`<button class=\"menu-item\" type=\"button\" data-do=\"match\">${g(\"search\")}${s.d?\"Wrong title?\":\"Find film details\"}</button>`:\"\"}\n        </div></div>\n      </div>\n      ${j?.d?`<p class=\"hero-left\"><span class=\"bar\"><i style=\"width:${(j.t/j.d*100).toFixed(1)}%\"></i></span>${l(me(j.t))} of ${l(me(j.d))}</p>`:\"\"}\n      ${E?`<p class=\"film-note\">Browsers can't play every ${l(le(e).toUpperCase())} file. If it doesn't play, use \\u201COpen in\\u201D.</p>`:\"\"}`})}function u(){const $=s.d||{},w=[[\"Director\",$.director],[\"Writer\",$.writer],[\"Cast\",$.cast],[\"Country\",$.country],[\"Awards\",$.awards]],{width:j,height:b}=e.videoMediaMetadata||{},d=[[\"Name\",e.name],[\"Size\",Y(e.size)],[\"Picture\",j&&b?`${j} \\xD7 ${b}`:\"\"],[\"Length\",xe(nt(e))],[\"Added\",Ye(e.createdTime||e.modifiedTime)],[\"Subtitles\",s.subs.map(C=>C.name).join(\", \")]],_=(C,I)=>{const x=I.filter(([,D])=>D&&D.length);return x.length?`<div><h2>${C}</h2><dl>${x.map(([D,r])=>`<dt>${D}</dt><dd>${l(Array.isArray(r)?r.join(\", \"):r)}</dd>`).join(\"\")}</dl></div>`:\"\"};p(\"#film-info\").innerHTML=`<section class=\"film-info\">${_(\"Details\",w)}${_(\"File\",d)}</section>`}function y(){const $=_=>_.files.some(C=>C.name===e.name),w=t.ep?s.groups.filter(_=>_.info.ep&&_.info.season===t.season&&Q(_.info.title)===Q(t.title)).sort((_,C)=>_.info.ep-C.info.ep):[];p(\"#film-eps\").innerHTML=w.length>1?`<section class=\"row-section\"><div class=\"row-head\"><h2>Season ${t.season}</h2></div><div class=\"episodes\">${w.map(_=>sn(_,_.files[0].href,s.d,$(_))).join(\"\")}</div></section>`:\"\";const j=s.groups.findIndex($),b=s.groups.slice(j+1).concat(s.groups.slice(0,Math.max(j,0))).filter(_=>!w.includes(_)).slice(0,40),d=!t.film;p(\"#film-more\").innerHTML=it(\"More in this folder\",b.map(({info:_,files:[C]})=>_e({href:C.href,key:Z(C.href),info:_,wide:d,img:G(C),title:_.film?_.title:C.name.replace(/\\.[^.]+$/,\"\"),tip:C.name,tag:W(C).label,meta:_.label||(d&&T.display_size?Y(C.size):\"\")}))),Be(p(\"#film-more\"))}const M=$=>w=>{n===O&&$(w)};c.addEventListener(\"click\",$=>{const w=$.target.closest(\"[data-version]\");if(w&&!$.ctrlKey&&!$.metaKey&&!$.shiftKey)return $.preventDefault(),q(w.getAttribute(\"href\"),!0);const j=$.target.closest(\"[data-do]\")?.dataset.do,b=s.d||{};if(j===\"copy\"&&ye(i),j===\"share\"&&ye(location.origin+Ce(),\"Page link copied\"),j===\"restart\"&&(s.versions.forEach(d=>N.set(ne,d.href?Z(d.href):o)),q(Ce()+\"&play=1\")),j===\"seen\"){const d=!N.read(Me)[o];N.set(Me,o,d&&Date.now(),1e3),d&&N.set(ne,o),$e(d?\"Marked as watched\":\"Marked as not watched\"),m()}if(j===\"list\"){const d=!N.read(Ve)[o];N.set(Ve,o,d&&{w:Date.now(),n:b.title||t.title,s:t.label,i:b.poster||\"\"}),$e(d?\"Added to My list\":\"Removed from My list\"),m()}j===\"match\"&&Rn(t,()=>Ie()),j&&V(\".menu.open\").forEach(d=>d.classList.remove(\"open\"))}),m(),u(),je(t,t.season).then(M($=>{(s.d===void 0||$)&&(s.d=$,m(),u(),t.ep&&y())})),It(e).then(M($=>{s.subs=$,$.length&&u()})).catch(()=>{}),He(\"video\").then(M($=>{s.groups=Re($,qe),s.versions=s.groups.find(w=>w.files.some(j=>j.name===e.name))?.files||[e],s.versions.length>1&&m(),y()})).catch(()=>{})}function Rn(e,n){const t=Qt(`<h2>Which title is this?</h2><p class=\"muted\">Your choice is saved in this browser. To set it for every visitor, add the IMDb ID to the file name, like <code>${l(e.title)} {tt1234567}</code>.</p>\n      <form class=\"match-form\"><input class=\"input\" type=\"search\" value=\"${l(e.title)}\" aria-label=\"Title\" autofocus><button class=\"btn btn-primary\">Search</button></form>\n      <div class=\"match-list\"></div>\n      <div class=\"match-end\"><button class=\"btn btn-ghost\" type=\"button\" data-pick=\"none\">Show no details</button>${N.read(kt)[xt(e)]?'<button class=\"btn btn-ghost\" type=\"button\" data-pick=\"auto\">Match automatically</button>':\"\"}</div>`,\"match\"),a=p(\".match-list\",t),i=async()=>{a.innerHTML='<div class=\"spinner\"></div>';const o=await fetch(`/${z.drive||0}:movie?${new URLSearchParams({find:p(\".input\",t).value,type:e.type})}`).then(s=>s.json()).catch(()=>({}));a.innerHTML=o.results?.length?o.results.map(s=>`<button type=\"button\" class=\"tile poster\" data-pick=\"${l(s.id)}\" data-type=\"${l(s.type)}\"><span class=\"tile-media\">${g(\"film\")}${se(s.poster)}</span><span class=\"tile-body\"><span class=\"tile-name\">${l(s.title)}</span><span class=\"tile-meta\">${l([s.year,s.type===\"series\"?\"Series\":\"\"].filter(Boolean).join(\" \\xB7 \"))}</span></span></button>`).join(\"\"):ue(\"search\",\"Nothing found\",\"Try fewer words, or the original title.\")};p(\"form\",t).addEventListener(\"submit\",o=>{o.preventDefault(),i()}),t.addEventListener(\"click\",o=>{const s=o.target.closest(\"[data-pick]\");if(!s)return;const c=s.dataset.pick;N.set(kt,xt(e),c===\"auto\"?null:c===\"none\"?\"none\":{id:c,type:s.dataset.type}),t.close(),n()}),i()}document.addEventListener(\"click\",e=>{const n=e.target.closest(\"[data-trailer]\");n&&Qt(`<iframe src=\"https://www.youtube-nocookie.com/embed/${l(n.dataset.trailer)}?autoplay=1&rel=0\" title=\"Trailer\" allow=\"autoplay; encrypted-media; fullscreen; picture-in-picture\" allowfullscreen></iframe>`,\"trailer\")});function on(e,n){return[...e.map(t=>t.href?Z(t.href):n),n].map(J).filter(t=>t&&t.t).sort((t,a)=>a.w-t.w)[0]||null}const Fn=`\n.gp{position:absolute;inset:0;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;color:#f3f4f6;text-align:left}\n.gp *{box-sizing:border-box}.gp button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0;text-align:left}\n.gp button:focus-visible{outline:2px solid #fff;outline-offset:2px}.gp svg{width:20px;height:20px;flex:none}\n.gp-corner{position:static}.gp-shade{position:absolute;inset:0;background:rgba(0,0,0,.45)}\n.gp-side{position:absolute;inset:0 0 0 auto;width:min(430px,100%);display:flex;flex-direction:column;background:rgba(24,25,28,.96);animation:gp-in .22s cubic-bezier(.2,.8,.2,1)}\n.gp-side header{display:flex;align-items:center;justify-content:space-between;padding:18px 20px 12px;font-size:17px;font-weight:600}\n.gp-side header button{width:40px;height:40px;border-radius:50%;display:grid;place-items:center}.gp-side header button:hover{background:rgba(255,255,255,.12)}\n.gp-list{overflow:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.25) transparent;padding:0 12px 104px;flex:1;overscroll-behavior:contain}\n.gp-item{display:grid;grid-template-columns:132px minmax(0,1fr);gap:12px;align-items:center;width:100%;padding:8px!important;border-radius:10px}\n.gp-item:hover{background:rgba(255,255,255,.08)!important}.gp-item[aria-current=true]{background:rgba(255,255,255,.13)!important}\n.gp-pic{position:relative;display:grid;place-items:center;aspect-ratio:16/9;border-radius:7px;overflow:hidden;background:#33363b;color:#9aa0a8}\n.gp-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.gp-pic i{position:absolute;left:0;bottom:0;height:3px;background:var(--gp-accent)}\n.gp-item b{display:block;font-weight:550;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.gp small{font-size:12.5px;color:#b4b9c0}\n.gp-card{display:flex;align-items:center;gap:14px;width:min(420px,calc(100vw - 32px));padding:10px;border-radius:14px;background:rgba(24,25,28,.95);box-shadow:0 12px 32px rgba(0,0,0,.4);animation:gp-up .25s cubic-bezier(.2,.8,.2,1)}\n.gp-card .gp-pic{width:136px;flex:none}.gp-card b{display:block;margin:1px 0 9px;font-size:14.5px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}\n.gp-btns{display:flex;gap:8px}.gp .gp-btn{height:34px;padding:0 14px;border-radius:9px;background:rgba(255,255,255,.14);font-weight:550;display:inline-flex;align-items:center;gap:8px}\n.gp .gp-btn:hover{background:rgba(255,255,255,.24)}.gp .gp-btn.main{background:#fff;color:#17181b}.gp .gp-btn.main:hover{background:#e3e5e8}\n.gp-skip{height:44px!important;padding:0 20px!important;border-radius:11px!important;background:#fff!important;color:#17181b!important;font-size:15px;box-shadow:0 8px 24px rgba(0,0,0,.35);animation:gp-up .25s cubic-bezier(.2,.8,.2,1)}\n.gp-still{display:flex;flex-direction:column;justify-content:center;padding:0 40% 0 max(5%,28px);background:linear-gradient(90deg,rgba(0,0,0,.82),rgba(0,0,0,.45) 55%,transparent);animation:gp-fade .5s}\n.gp-still img{max-width:min(320px,60%);max-height:110px;object-fit:contain;object-position:left;margin-bottom:18px}\n.gp-still h2{margin:0 0 6px;font-size:clamp(24px,3.4vw,42px);line-height:1.12;letter-spacing:-.02em}.gp-still h3{margin:0 0 6px;font-size:clamp(17px,1.8vw,22px);font-weight:600}\n.gp-still p{margin:8px 0 0;font-size:clamp(14px,1.25vw,17px);line-height:1.55;max-width:62ch;color:#dfe2e6;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}\n@media(max-width:640px){.gp-still{padding:0 12% 0 24px}.gp-item{grid-template-columns:108px minmax(0,1fr)}.gp-card .gp-pic{width:104px}}\n@keyframes gp-in{from{transform:translateX(40px);opacity:0}}@keyframes gp-up{from{transform:translateY(14px);opacity:0}}@keyframes gp-fade{from{opacity:0}}\n@media(prefers-reduced-motion:reduce){.gp *,.gp{animation:none!important}}`;function st(e,n=\"\"){const t=document.createElement(\"div\");return t.className=\"gp \"+n,t.style.setProperty(\"--gp-accent\",getComputedStyle(document.documentElement).getPropertyValue(\"--accent\")||\"#2e90d1\"),t.innerHTML=`<style>${Fn}</style>${e}`,t}const Ht=\"gdi-quality\";function ot(e){const n=+localStorage.getItem(Ht)||0;return n&&e.find(t=>W(t).height<=n)||e[0]}let S=null;const ge=(e,n)=>({title:n?.title||e.title,sub:e.ep?[e.label,(n?.episodes||[]).find(t=>t.n===e.ep)?.title||e.sub].filter(Boolean).join(\" \\xB7 \"):\"\",image:(n?.episodes||[]).find(t=>t.n===e.ep)?.image||Kt(n?.backdrop)||\"\"}),be=()=>S.groups.indexOf(S.group);async function Bn(e,n){const t=document.createElement(\"div\");t.className=\"theater\";const a=pe(e,qe());t.innerHTML=`<div class=\"stage\" id=\"preview\"><div class=\"spinner\"></div></div>\n<div class=\"theater-top\"><button class=\"btn btn-ghost btn-icon\" id=\"theater-back\" aria-label=\"Back\">${g(\"back\")}</button><span>${l([a.title,ge(a,fe(a,a.season)).sub].filter(Boolean).join(\" \\xB7 \"))}</span></div>`,oe().innerHTML=\"\",document.body.appendChild(t),document.body.classList.add(\"theater-on\");let i;const o=()=>{t.classList.remove(\"idle\"),clearTimeout(i),i=setTimeout(()=>{t.querySelector(\".spinner, .empty, .gp\")||t.classList.add(\"idle\")},3e3)},s=M=>{M.key===\"Escape\"&&!document.fullscreenElement&&!M.defaultPrevented&&Dt()};[\"pointermove\",\"pointerdown\",\"keydown\"].forEach(M=>t.addEventListener(M,o)),document.addEventListener(\"keydown\",s),o(),p(\"#theater-back\").addEventListener(\"click\",Dt),ae(()=>{clearTimeout(i),document.removeEventListener(\"keydown\",s),document.body.classList.remove(\"theater-on\"),t.remove(),S=null});const c=await We(He(\"video\"),5e3,[]);if(n!==O)return;const m=Re(c.filter(M=>le(M)!==\"m3u8\"),qe);let u=m.find(M=>M.files.some($=>$.name===e.name));u||(u={info:a,files:[e]},m.length=0,m.push(u)),S={file:e,group:u,groups:m,d:fe(a,a.season)},je(a,a.season).then(M=>{S?.group===u&&(S.d=M)});const y=p(\"#preview\");Wn(y,e,re(e.link),n).catch(M=>{n===O&&(y.innerHTML=Se(M))})}function Dt(){document.fullscreenElement&&document.exitFullscreen().catch(()=>{}),history.state?.film?(Ze=Ce(),history.back()):q(Ce(),!0)}function rn(e,n,t){const a=p(\".theater\"),i=Object.assign(document.createElement(\"div\"),{className:\"sr-only\"});i.setAttribute(\"role\",\"status\"),a.append(i);let o;const s=()=>{clearTimeout(o),o=setTimeout(()=>{i.textContent=`${me(e.currentTime)} of ${me(e.duration||0)}`},700)},c=()=>S.groups[be()+1],m=()=>{const x=c();return S.group.info.ep&&x?.info.ep?x:null},u=(x,D)=>ge(x.info,D).image||G(x.files[0]);let y=\"\",M=null,$;const w=x=>{n.hide(x),y===x&&(y=\"\")};function j(){if(y===\"list\")return w(\"list\");w(\"still\");const x=S.d,D=be(),r=st(`<div class=\"gp-shade\" data-x></div><aside class=\"gp-side\" role=\"dialog\" aria-label=\"Videos in this folder\"><header>${S.group.info.ep?\"Season \"+S.group.info.season:\"In this folder\"}<button data-x aria-label=\"Close\">${g(\"x\")}</button></header><div class=\"gp-list\">${S.groups.map((E,f)=>{const h=ge(E.info,Q(E.info.title)===Q(S.group.info.title)?x:fe(E.info,E.info.season)),A=J(Z(E.files[0].href||\"\"));return`<button class=\"gp-item\" data-i=\"${f}\" aria-current=\"${f===D}\"><span class=\"gp-pic\">${g(\"film\")}${se(h.image&&E.info.ep?h.image:G(E.files[0])||h.image)}${A?.d?`<i style=\"width:${A.t/A.d*100}%\"></i>`:\"\"}</span><span><b>${l(E.info.ep?h.sub.replace(/^S\\d+ E(\\d+)( · )?/,(k,H,L)=>L?H+\". \":\"Episode \"+H):h.title)}</b><small>${l([xe(nt(E.files[0])),E.files.map(k=>W(k).label).filter(Boolean).join(\", \"),f===D?\"Playing\":\"\"].filter(Boolean).join(\" \\xB7 \"))}</small></span></button>`}).join(\"\")}</div></aside>`);r.addEventListener(\"click\",E=>{if(E.stopPropagation(),E.target.closest(\"[data-x]\"))return w(\"list\");const f=E.target.closest(\"[data-i]\");f&&(w(\"list\"),+f.dataset.i!==be()&&t(+f.dataset.i))}),n.show(\"list\",r,\"fill\"),y=\"list\";const v=p(\"[aria-current=true]\",r);v?.scrollIntoView({block:\"center\"}),v?.focus({preventScroll:!0})}function b(){const x=m();if(!x||M===S.group||y===\"next\"||(y===\"skip\"&&w(\"skip\"),y))return;const D=ge(x.info,S.d),r=st(`<div class=\"gp-card\" role=\"dialog\" aria-label=\"Up next\"><span class=\"gp-pic\">${g(\"film\")}${se(u(x,S.d))}</span><span><small>Up next</small><b>${l(D.sub||D.title)}</b><span class=\"gp-btns\"><button class=\"gp-btn main\" data-go>Play now</button><button class=\"gp-btn\" data-no>Hide</button></span></span></div>`,\"gp-corner\");r.addEventListener(\"click\",v=>{v.stopPropagation(),v.target.closest(\"[data-go]\")&&(w(\"next\"),t(be()+1)),v.target.closest(\"[data-no]\")&&(M=S.group,w(\"next\"))}),n.show(\"next\",r,\"bottom-end\"),y=\"next\"}function d(x){const D=n.chapters?.()||[],r=D.find((f,h)=>x>=f.start&&x<(f.end||D[h+1]?.start||1/0)-1),v=String(r?.title||\"\").trim(),E=/^(intro|opening|op|title sequence|opening credits|main titles?)\\b/i.test(v)?\"intro\":/\\b(recap|previously)\\b/i.test(v)?\"recap\":/^(end(ing)? credits|credits|ending|outro|ed)\\b/i.test(v)?\"credits\":\"\";return E?{kind:E,end:r.end||D[D.indexOf(r)+1]?.start}:null}function _(){const x=e.currentTime,D=e.duration;if(!S||!D||!isFinite(D))return;const r=d(x);if(m()&&D>40&&(D-x<=20||r?.kind===\"credits\"))return b();if(y===\"next\"&&w(\"next\"),r&&r.end&&r.kind!==\"credits\"){if(y)return;const v=st(`<button class=\"gp-btn gp-skip\">Skip ${r.kind}${g(\"next\")}</button>`,\"gp-corner\");v.addEventListener(\"click\",E=>{E.stopPropagation(),e.currentTime=r.end,w(\"skip\")}),n.show(\"skip\",v,\"bottom-end\"),y=\"skip\"}else y===\"skip\"&&w(\"skip\")}function C(){clearTimeout($),y===\"still\"&&w(\"still\"),!(!e.paused||e.ended||!S?.d)&&($=setTimeout(()=>{if(!S?.d||!e.paused||y||!(e.currentTime>0))return;const{d:x,group:{info:D}}=S,r=ge(D,x),v=(x.episodes||[]).find(E=>E.n===D.ep)?.plot||x.plot;n.show(\"still\",st(`${x.logo?`<img src=\"${l(x.logo)}\" alt=\"\" referrerpolicy=\"no-referrer\" onerror=\"this.nextElementSibling.hidden=false;this.remove()\"><h2 hidden>${l(r.title)}</h2>`:`<h2>${l(r.title)}</h2>`}${r.sub?`<h3>${l(r.sub)}</h3>`:\"\"}<small>${l([x.year,xe(Math.round(e.duration/60)),x.rating?\"IMDb \"+x.rating.toFixed(1):\"\",(x.genres||[]).slice(0,3).join(\", \")].filter(Boolean).join(\"  \\xB7  \"))}</small><p>${l(v)}</p>`,\"gp-still\"),\"fill\",!1),y=\"still\"},5e3))}e.addEventListener(\"timeupdate\",_),[\"pause\",\"play\",\"seeking\"].forEach(x=>e.addEventListener(x,C)),[\"pointermove\",\"pointerdown\",\"keydown\"].forEach(x=>a.addEventListener(x,C));const I=x=>{x.key===\"Escape\"&&y===\"list\"&&(x.preventDefault(),x.stopPropagation(),w(\"list\")),x.key.toLowerCase()===\"e\"&&!x.ctrlKey&&!x.metaKey&&!x.altKey&&S?.groups.length>1&&j(),/^(Arrow(Left|Right)|Home|End|[jl\\d])$/i.test(x.key)&&s()};return document.addEventListener(\"keydown\",I,!0),ae(()=>{clearTimeout($),clearTimeout(o),document.removeEventListener(\"keydown\",I,!0)}),{toggleList:j,follow:m,sayTime:s,reset(){[\"list\",\"next\",\"skip\",\"still\"].forEach(w),M=null}}}function ln(e){const n=ce(e),t=re(e.link),a=Ae[e.mimeType],i=n===\"audio\"&&T.disable_audio_download,o=[a?a.name:le(e).toUpperCase(),Y(e.size),Ye(e.modifiedTime,!0)].filter(Boolean);let s=\"\";return a?s=a.formats.map((c,m)=>`<a class=\"btn${m===0?\" btn-primary\":\"\"}\" href=\"${l(t)}&fmt=${c}\" download>${g(\"download\")}${c.toUpperCase()}</a>`).join(\"\"):i||(s=`<a class=\"btn btn-primary\" href=\"${l(t)}\" download>${g(\"download\")}Download</a>\n        <button class=\"btn\" data-copy=\"${l(t)}\">${g(\"link\")}Copy link</button>\n        ${n===\"audio\"?an(e,t,!0):\"\"}`),`<div class=\"viewer-title\">${mt(e)}<div><h1 title=\"${l(e.name)}\">${l(e.name)}</h1><p class=\"muted\">${l(o.join(\" \\xB7 \"))}</p></div></div>\n    <div class=\"viewer-actions\">${s}</div>`}function Un(e,n){const t=ce(e),a=re(e.link),i=Ae[e.mimeType];p(\".viewer\").outerHTML=`<section class=\"viewer card\">\n  <div class=\"viewer-head\">${ln(e)}</div>\n  <div class=\"viewer-body\" id=\"preview\"></div>\n</section>`,p(\".viewer\").addEventListener(\"click\",c=>{const m=c.target.closest(\"[data-copy]\");m&&ye(m.dataset.copy)});const o=p(\"#preview\"),s={audio:Gn,image:Xn,pdf:Yn,code:Qn};i?o.innerHTML=ue(i.icon,\"Export to download\",`${i.name}s can't be previewed here. Choose a format above.`):s[t]&&!(T.disable_player&&t===\"audio\")?Promise.resolve(s[t](o,e,a,n)).catch(c=>{n===O&&(o.innerHTML=Se(c))}):o.innerHTML=ue(t===\"file\"?\"file\":t,\"No preview available\",t===\"audio\"&&T.disable_audio_download?\"\":\"Download the file to open it.\")}async function He(e){if(z.fallback)return[];const n=location.pathname.replace(/[^/]*$/,\"\");let t=Ke(\"p:\"+n);if(!t||!t.done){const i=[];let o=null,s=0;for(let c=0;c<10;c++){const m=await we(n,{page_token:o,page_index:s,password:ut(n)});if(i.push(...m?.data?.files||[]),o=m.nextPageToken,s=(m.curPageIndex||0)+1,!o)break}t={items:i},Qe.set(\"p:\"+n,{items:i,next:null,index:s,done:!0,t:Date.now()})}const a=typeof e==\"function\"?e:i=>ce(i)===e;return t.items.filter(a).sort((i,o)=>i.name.localeCompare(o.name,void 0,{numeric:!0})).map(i=>({...i,href:n+encodeURIComponent(i.name)+\"?a=view\"}))}const rt=/\\.(srt|vtt|ass|ssa)$/i;function cn(e){if(!/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(e))return\"\";try{const n=new Intl.DisplayNames([navigator.language||\"en\"],{type:\"language\"}).of(e);return n&&n.toLowerCase()!==e.toLowerCase()?n:\"\"}catch{return\"\"}}async function It(e){if(U.subtitles===!1||z.fallback)return[];const n=await He(s=>rt.test(s.name));if(!n.length)return[];const t=e.name.replace(/\\.[^.]+$/,\"\").toLowerCase();let a=n.filter(s=>s.name.toLowerCase().startsWith(t)),i=!0;!a.length&&(await He(\"video\")).length===1&&(a=n,i=!1);const o=(navigator.language||\"en\").slice(0,2).toLowerCase();return a.map(s=>{const c=i?s.name.slice(t.length).replace(rt,\"\").replace(/^[\\s._-]+/,\"\"):s.name.replace(rt,\"\"),m=c.split(/[\\s._-]+/).filter(Boolean),u=m.find($=>cn($))||\"\",y=i?m.map($=>cn($)||$).join(\" \"):c,M=le(s).toLowerCase()===\"ssa\"?\"ass\":le(s).toLowerCase();return{name:y||\"Default\",lang:u.toLowerCase(),type:M,url:dt(s.link)}}).sort((s,c)=>c.lang.startsWith(o)-s.lang.startsWith(o)||s.name.localeCompare(c.name))}function Vn(e){const n=t=>{const[a,i,o]=t.trim().split(\":\");return a.padStart(2,\"0\")+\":\"+i+\":\"+o.padEnd(6,\"0\")};return`WEBVTT\n\n`+e.split(`\n`).filter(t=>/^Dialogue:/.test(t)).map(t=>{const a=t.slice(9).split(\",\");return{start:n(a[1]),end:n(a[2]),text:a.slice(9).join(\",\").replace(/\\{[^}]*\\}/g,\"\").replace(/\\\\N/gi,`\n`).replace(/\\\\h/g,\" \").trim()}}).filter(t=>t.text).sort((t,a)=>t.start<a.start?-1:1).map(t=>`${t.start} --> ${t.end}\n${t.text}\n`).join(`\n`)}const Pt=new Map;async function Kn(e){return Pt.has(e.url)||Pt.set(e.url,fetch(e.url).then(n=>n.ok?n.text():Promise.reject(new Error(n.status))).then(n=>(n=n.replace(/^\\uFEFF/,\"\").replace(/\\r\\n?/g,`\n`),e.type===\"ass\"&&(n=Vn(n)),e.type===\"srt\"&&(n=`WEBVTT\n\n`+n.replace(/(\\d\\d:\\d\\d:\\d\\d),(\\d{3})/g,\"$1.$2\")),URL.createObjectURL(new Blob([n],{type:\"text/vtt\"})))).catch(()=>null)),Pt.get(e.url)}async function dn(e){const n=await Promise.all(e.map(Kn));return e.map((t,a)=>({...t,vtt:n[a]})).filter(t=>t.vtt)}const We=(e,n,t)=>Promise.race([e.catch(()=>t),new Promise(a=>setTimeout(()=>a(t),n))]),lt=()=>location.pathname+(z.fallback?\"?id=\"+z.id:\"\"),pn=()=>z.t||(U.remember_position===!1?0:on(S.group.files,lt())?.t||0);function zt(e,n){if(U.remember_position===!1||!S)return;const t=lt(),a=ge(S.group.info,S.d);En(t,e,n,{n:a.title,s:a.sub,i:a.image||G(S.file)}),S.group.files.forEach(o=>{const s=o.href&&Z(o.href);s&&s!==t&&J(s)&&N.set(ne,s)});const i=S.groups[be()+1];if(!J(t)&&e>5&&S.group.info.ep&&i?.info.ep&&!J(Z(i.files[0].href))){const o=ge(i.info,S.d);N.set(ne,Z(ot(i.files).href),{t:0,d:0,w:Date.now(),n:o.title,s:o.sub,i:o.image||G(i.files[0])},100)}}function De(e){let n=0;const t=()=>{const o=pn();o&&o<e.duration-10&&(e.currentTime=o)};e.localName===\"movi-player\"||(e.readyState>=1?t():e.addEventListener(\"loadedmetadata\",t,{once:!0}));const a=()=>{n=Date.now(),e.duration&&zt(e.currentTime,e.duration)};e.addEventListener(\"timeupdate\",()=>{!e.paused&&Date.now()-n>4e3&&a()}),e.addEventListener(\"pause\",a),e.addEventListener(\"ended\",()=>zt(e.duration,e.duration));const i=()=>{document.visibilityState===\"hidden\"&&a()};document.addEventListener(\"visibilitychange\",i),ae(()=>document.removeEventListener(\"visibilitychange\",i))}function qn(e,n){const t=p(\".theater\"),a=p(\".stage\",t),i=document.createElement(\"div\");i.className=\"seek-note\",i.setAttribute(\"aria-hidden\",\"true\"),t.append(i);let o=0,s=0,c;const m=w=>{isFinite(e.duration)&&(e.currentTime=Math.min(Math.max(0,w),e.duration-.1))},u=w=>{(!o||Math.sign(o)!==Math.sign(w))&&(o=0,s=e.currentTime),o+=w,s=Math.min(Math.max(0,s+w),e.duration||0),m(s),i.textContent=`${o>0?\"+\":\"\\u2212\"}${Math.abs(o)} s`,i.className=\"seek-note show \"+(w>0?\"right\":\"left\"),clearTimeout(c),c=setTimeout(()=>{i.classList.remove(\"show\"),o=0},800),n()},y=w=>{if(w.ctrlKey||w.metaKey||w.altKey||w.shiftKey||t.querySelector(\".gp [data-i]\")||/INPUT|SELECT|TEXTAREA/.test(w.target.tagName)||w.target.closest?.(\"[role^=menu],[role=slider]\"))return;const j=w.key.toLowerCase(),b=j===\"arrowleft\"||j===\"j\"?()=>u(-10):j===\"arrowright\"||j===\"l\"?()=>u(10):/^\\d$/.test(j)?()=>m(e.duration*j/10):j===\"home\"?()=>m(0):j===\"end\"?()=>m(e.duration):null;!b||!e.duration||(w.preventDefault(),w.stopImmediatePropagation(),b())};let M={t:0,side:0};const $=w=>{const j=w.changedTouches[0],b=a.getBoundingClientRect(),d=(j.clientX-b.left)/b.width,_=d<.35?-1:d>.65?1:0,C=_&&_===M.side&&Date.now()-M.t<320&&(j.clientY-b.top)/b.height<.82;M={t:Date.now(),side:_},C&&(w.cancelable&&w.preventDefault(),w.stopPropagation(),u(_*10))};return document.addEventListener(\"keydown\",y,!0),a.addEventListener(\"touchend\",$,{capture:!0,passive:!1}),ae(()=>{clearTimeout(c),document.removeEventListener(\"keydown\",y,!0)}),u}function Ge(e){const n=p(\".theater\"),t=p(\".theater-top\"),{files:a}=S.group,i=u=>{history.replaceState(history.state,\"\",u.href+\"&play=1\"),he={key:Z(u.href),file:u,t:Date.now()},Ie()},o=new Map,s=u=>{o.get(u)?.remove(),o.delete(u)},c=rn(e,{show(u,y,M){s(u),M===\"bottom-end\"&&y.classList.add(\"gp-float\"),n.appendChild(y),o.set(u,y)},hide:s},u=>i(ot(S.groups[u].files))),m=qn(e,c.sayTime);if(a.length>1){const u=$t(a),y=Object.assign(document.createElement(\"select\"),{className:\"theater-quality\",title:\"Quality\",innerHTML:a.map((M,$)=>`<option value=\"${$}\"${M.name===S.file.name?\" selected\":\"\"}>${l(u[$])}</option>`).join(\"\")});y.setAttribute(\"aria-label\",\"Quality\"),y.addEventListener(\"change\",()=>{const M=a[y.value];localStorage.setItem(Ht,W(M).height),N.set(ne,lt()),e.currentTime>5&&N.set(ne,Z(M.href),{t:Math.floor(e.currentTime),d:Math.floor(e.duration),w:Date.now(),n:S.group.info.title},100),e.pause(),i(M)}),t.append(y)}if(S.groups.length>1){const u=Object.assign(document.createElement(\"button\"),{className:\"btn btn-ghost btn-icon\",type:\"button\",title:\"Episodes and videos (E)\",innerHTML:g(\"list\")});u.setAttribute(\"aria-label\",\"Episodes and videos\"),u.addEventListener(\"click\",c.toggleList),t.append(u)}return e.addEventListener(\"ended\",()=>{c.follow()&&i(ot(S.groups[be()+1].files))}),m}async function Wn(e,n,t,a){const i=T.poster||S.d?.backdrop||G(n,!0),o=/\\.m3u8$/i.test(n.name);let s=U.player||\"movi\";s===\"movi\"&&(o||!window.VideoDecoder)&&(s=\"artplayer\");const c=n.mimeType&&n.mimeType.startsWith(\"video/\")&&!/matroska|x-msvideo|x-ms-wmv/.test(n.mimeType)?n.mimeType:\"video/mp4\",m=()=>K(\"https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js\");e.innerHTML='<div class=\"spinner\"></div>';const u=getComputedStyle(document.documentElement).getPropertyValue(\"--accent\").trim()||\"#2e90d1\",y=b=>{const d=b.play();d&&d.catch&&d.catch(()=>{})},M=await We(It(n),4e3,[]);if(a!==O)return;const $=(b,d=0)=>b.map((_,C)=>'<track kind=\"subtitles\" label=\"'+l(_.name)+'\" srclang=\"'+l(_.lang||\"und\")+'\" src=\"'+l(_.vtt)+'\"'+(C===d?\" default\":\"\")+\">\").join(\"\"),w=(b,d)=>'<video id=\"'+b+'\" class=\"video\" playsinline controls preload=\"metadata\"'+(i?' poster=\"'+l(i)+'\"':\"\")+'><source src=\"'+l(t)+'\" type=\"'+(o?\"application/x-mpegURL\":l(c))+'\">'+$(d)+\"</video>\";if(s===\"artplayer\"){e.innerHTML='<div id=\"art\" class=\"art-box\"></div>';try{await Promise.all([K(\"https://cdn.jsdelivr.net/npm/artplayer@\"+(U.artplayer_version||\"5.4.0\")+\"/dist/artplayer.js\"),o?m():null])}catch{e.innerHTML=w(\"video\",[]);return}if(a!==O)return;const b=Object.assign(document.createElement(\"input\"),{type:\"file\",accept:\".srt,.vtt,.ass,.ssa\",hidden:!0});e.appendChild(b);const d=[[\"Small\",\"18px\"],[\"Medium\",\"24px\"],[\"Large\",\"32px\"],[\"Huge\",\"42px\"]],_=[];M.length&&_.push({name:\"subs\",width:260,html:\"Subtitle\",tooltip:M[0].name,icon:g(\"file\",\"sm\"),selector:[{html:\"Off\",off:!0},...M.map((I,x)=>({html:l(I.name),default:x===0,url:I.url,type:I.type}))],onSelect(I){return I.off?C.subtitle.show=!1:(C.subtitle.switch(I.url,{name:I.html,type:I.type}),C.subtitle.show=!0),I.html}}),_.push({html:\"Subtitle size\",tooltip:\"Medium\",icon:g(\"file\",\"sm\"),selector:d.map(([I,x])=>({html:I,default:I===\"Medium\",px:x})),onSelect(I){return C.subtitle.style({fontSize:I.px}),I.html}}),_.push({html:\"Load subtitle from device\",icon:g(\"download\",\"sm\"),onClick(){return b.click(),\"Choose\\u2026\"}});const C=new window.Artplayer({container:\"#art\",url:t,poster:i,title:n.name,theme:u,volume:.8,type:o?\"m3u8\":\"\",lang:(navigator.language||\"en\").toLowerCase(),setting:!0,settings:_,playbackRate:!0,aspectRatio:!0,flip:!0,subtitleOffset:!0,pip:!0,screenshot:!0,fullscreen:!0,fullscreenWeb:!1,miniProgressBar:!0,mutex:!0,hotkey:!0,fastForward:!0,lock:!0,gesture:!0,autoOrientation:!0,playsInline:!0,airplay:!0,backdrop:!0,autoSize:!1,autoMini:!1,moreVideoAttr:{preload:\"metadata\"},subtitle:M.length?{url:M[0].url,type:M[0].type,name:M[0].name,escape:!0,encoding:\"utf-8\",style:{fontSize:\"24px\",textShadow:\"0 1px 3px #000, 0 0 6px #000\"}}:{},customType:{m3u8(I,x,D){if(window.Hls&&window.Hls.isSupported()){D.hls&&D.hls.destroy();const r=new window.Hls;r.loadSource(x),r.attachMedia(I),D.hls=r,D.on(\"destroy\",()=>r.destroy())}else I.src=x}}});b.addEventListener(\"change\",()=>{const I=b.files[0];if(!I)return;const x=(I.name.match(rt)||[])[1]||\"srt\";C.subtitle.switch(URL.createObjectURL(I),{name:I.name,type:x.toLowerCase()===\"ssa\"?\"ass\":x.toLowerCase()}),C.subtitle.show=!0,C.notice.show=\"Subtitle: \"+I.name,b.value=\"\"}),C.on(\"ready\",()=>{De(C.video);const I=Ge(C.video);[[\"back\",-10,\"Back 10 seconds\"],[\"forward\",10,\"Forward 10 seconds\"]].forEach(([x,D,r],v)=>C.controls.add({name:x,position:\"left\",index:11+v,html:`<span${D>0?' style=\"display:flex;transform:scaleX(-1)\"':' style=\"display:flex\"'}>${g(\"restart\")}</span>`,tooltip:r,click:()=>I(D)})),y(C)}),ae(()=>C.destroy(!1));return}const j=M.length&&s!==\"jwplayer\"?await We(dn(M),5e3,[]):[];if(a===O)if(s===\"movi\"){const b=\"https://cdn.jsdelivr.net/npm/movi-player@\"+(U.movi_version||\"0.4.1\")+\"/dist/\";try{await K(b+\"element.slim.global.js\")}catch{e.innerHTML=w(\"video\",j);return}if(a!==O)return;p(\".theater-top\")?.remove();const d=document.createElement(\"movi-player\"),_={class:\"art-box\",controls:\"\",playsinline:\"\",preload:\"auto\",wasmurl:b+\"movi.wasm\",fallback:\"native\",autoplay:\"\",showtitle:\"\",titlemode:\"both back\",theme:\"dark\",themecolor:u,subtitlepicker:\"\",thumb:\"\",fastseek:\"\",doubletap:\"true\",smoothwarning:\"\",persist:\"volume muted speed audiolang subtitlelang stablevolume ambient\",persistkey:\"gdi\"};for(const[k,H]of Object.entries(_))d.setAttribute(k,H);const C=(navigator.language||\"en\").slice(0,2).toLowerCase(),I=k=>re(k.link),x=()=>{const k=ge(S.group.info,S.d);d.setAttribute(\"title\",[k.title,k.sub].filter(Boolean).join(\" \\xB7 \"));const H=T.poster||S.d?.backdrop||G(S.file,!0);H?d.setAttribute(\"poster\",H):d.removeAttribute(\"poster\")},D=(k,H)=>{const{file:L,group:{files:P}}=S;x();const ee=pn();ee?d.setAttribute(\"startat\",ee):d.removeAttribute(\"startat\");const Le=k.findIndex(X=>!X.lang||X.lang.startsWith(C)),ct=$t(P),ve=P.length<2?\"\":P.map((X,Zn)=>{const un=(X.videoMediaMetadata?.durationMillis||0)/1e3||(S.d?.runtime||0)*60;return`<source src=\"${l(I(X))}\" data-label=\"${l(ct[Zn])}\" data-height=\"${W(X).height||1}\"${un&&X.size?` data-bandwidth=\"${Math.round(X.size*8/un)}\"`:\"\"}${X.name===L.name?\" data-default\":\"\"}>`}).join(\"\"),Te='<span slot=\"spinner\" class=\"spinner\"></span>';if(!H){d.innerHTML=Te+ve+$(k,Le),ve||(d.src=I(L));return}d.innerHTML=Te+ve,d.source({video:{src:I(L)},subtitles:k.map(X=>({src:X.vtt,lang:X.lang||\"und\",label:X.name,format:\"vtt\"}))}),Le>=0&&d.addEventListener(\"loadeddata\",()=>d.selectSubtitleLang(k[Le].lang||\"und\"),{once:!0})};D(j),De(d),e.replaceChildren(d),d.addEventListener(\"back\",k=>{k.preventDefault(),Dt()}),ae(()=>{d.pause(),d.remove()}),d.setShortcut(\"loop\",\"o\"),d.setShortcut(\"seekback\",[\"arrowleft\",\"j\"]),d.setShortcut(\"seekforward\",[\"arrowright\",\"l\"]);const r=rn(d,{show:(k,H,L,P=!0)=>d.showOverlay({id:k,content:H,placement:L,interactive:P}),hide:k=>d.hideOverlay(k),chapters:()=>d.player?.getChapters?.()||[]},k=>d.playItem(k)),{groups:v}=S;v.length>1&&d.addControl({id:\"episodes\",label:S.group.info.ep?\"Episodes\":\"In this folder\",icon:g(\"list\"),placement:[\"bar\",\"menu\"],before:[\"settings\",\"fullscreen\"],shortcutHint:\"E\",onSelect:r.toggleList}),d.addControl({id:\"copy-time\",label:\"Copy link at this time\",icon:g(\"link\"),placement:[\"menu\"],onSelect:()=>{ye(location.origin+Ce()+\"&play=1&t=\"+Math.floor(d.currentTime)),d.showOsd(\"Link copied\")}});let E;const f=[[\"off\",\"Off\"],[\"15\",\"15 minutes\"],[\"30\",\"30 minutes\"],[\"45\",\"45 minutes\"],[\"60\",\"1 hour\"],[\"end\",\"End of this video\"]];let h=!1;if(d.addControl({id:\"sleep\",label:\"Sleep timer\",icon:g(\"moon\"),placement:[\"menu\"],value:\"off\",items:f.map(([k,H])=>({id:k,label:H})),onPick(k){clearTimeout(E),h=k===\"end\",d.updateControl(\"sleep\",{value:k}),+k&&(E=setTimeout(()=>{d.pause(),d.updateControl(\"sleep\",{value:\"off\"}),d.showOsd(\"Sleep timer: paused\")},k*6e4)),d.showOsd(k===\"off\"?\"Sleep timer off\":\"Sleep timer: \"+f.find(H=>H[0]===k)[1])}}),ae(()=>clearTimeout(E)),d.addEventListener(\"qualitychange\",()=>{const k=d.currentSrc||d.src,H=S?.group.files.find(L=>I(L)===k);!H||H===S.file||(S.file=H,S.group.files.length>1&&localStorage.setItem(Ht,W(H).height))}),je(S.group.info,S.group.info.season).then(()=>{a===O&&S&&x()}),v.length<2)return;const A=be();S.group.info.ep&&d.setAttribute(\"autoadvance\",\"4\"),d.playlist=v.map(k=>({title:[k.info.title,k.info.label].filter(Boolean).join(\" \\xB7 \"),poster:G(k.files[0])||void 0})),d.playlistIndex=A,d.addEventListener(\"itemchange\",async k=>{k.preventDefault();const H=v[k.detail.index];if(!H||H===S.group)return;if(h&&d.ended){h=!1,d.updateControl(\"sleep\",{value:\"off\"}),d.playlistIndex=be();return}d.ended||zt(d.currentTime,d.duration),d.pause(),r.reset();const L=ot(H.files);history.replaceState(history.state,\"\",L.href+\"&play=1\"),z=Je(),S={...S,file:L,group:H,d:fe(H.info,H.info.season)},he={key:location.pathname,file:L,t:Date.now()},ie(L.name);const[P,ee]=await Promise.all([We(It(L).then(dn),5e3,[]),We(je(H.info,H.info.season),1500,null)]);a!==O||S.group!==H||(S.d=ee,D(P,!0),d.playlistIndex=k.detail.index,y(d))})}else s===\"videojs\"?(e.innerHTML='<video id=\"vjs\" class=\"video-js vjs-big-play-centered\" controls preload=\"metadata\"'+(i?' poster=\"'+l(i)+'\"':\"\")+'><source src=\"'+l(t)+'\" type=\"'+(o?\"application/x-mpegURL\":l(c))+'\">'+$(j)+\"</video>\",pt(\"https://vjs.zencdn.net/\"+U.videojs_version+\"/video-js.css\"),K(\"https://vjs.zencdn.net/\"+U.videojs_version+\"/video.min.js\").then(()=>{const b=window.videojs(\"vjs\",{playbackRates:[.5,.75,1,1.25,1.5,2],controlBar:{pictureInPictureToggle:!0,skipButtons:{backward:10,forward:10}}});ae(()=>b.dispose()),b.ready(()=>{const d=b.tech(!0).el();De(d),Ge(d),y(d)})})):s===\"dplayer\"?(e.innerHTML='<div id=\"dplayer\"></div>',pt(\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.css\"),(o?m():Promise.resolve()).then(()=>K(\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.js\")).then(()=>{const b=new window.DPlayer({container:p(\"#dplayer\"),screenshot:!0,hotkey:!0,playbackSpeed:[.5,.75,1,1.25,1.5,2],theme:u,video:{url:t,pic:i,type:o?\"hls\":\"auto\"},subtitle:j[0]?{url:j[0].vtt,type:\"webvtt\",fontSize:\"24px\"}:void 0});ae(()=>b.destroy()),De(b.video),Ge(b.video),y(b)})):s===\"jwplayer\"?(e.innerHTML='<div id=\"jw\"></div>',K(\"https://ssl.p.jwpcdn.com/player/v/\"+U.jwplayer_version+\"/jwplayer.js\").then(()=>window.jwplayer(\"jw\").setup({file:t,type:o?\"hls\":\"mp4\",image:i,width:\"100%\",height:\"100%\",autostart:!0,title:n.name,playbackRateControls:!0,tracks:M.filter(b=>b.type!==\"ass\").map((b,d)=>({file:b.url,label:b.name,kind:\"captions\",default:d===0}))}))):s===\"native\"?(e.innerHTML=w(\"video\",j),De(p(\"#video\")),Ge(p(\"#video\")),y(p(\"#video\"))):(e.innerHTML=w(\"plyr\",j),De(p(\"#plyr\")),Ge(p(\"#plyr\")),y(p(\"#plyr\")),pt(\"https://cdn.plyr.io/\"+U.plyr_io_version+\"/plyr.css\"),K(\"https://cdn.plyr.io/\"+U.plyr_io_version+\"/plyr.polyfilled.js\").then(()=>{a===O&&ae((b=>()=>b.destroy())(new window.Plyr(\"#plyr\",{keyboard:{focused:!0,global:!0},settings:[\"captions\",\"quality\",\"speed\",\"loop\"],controls:[\"play-large\",\"rewind\",\"play\",\"fast-forward\",\"progress\",\"current-time\",\"duration\",\"mute\",\"volume\",\"captions\",\"settings\",\"pip\",\"airplay\",\"fullscreen\"],captions:{active:j.length>0,update:!0,language:\"auto\"},speed:{selected:1,options:[.5,.75,1,1.25,1.5,2]}})))}).catch(()=>{}))}async function Gn(e,n,t,a){const i=T.audioposter?`<img src=\"${l(T.audioposter)}\" alt=\"\">`:g(\"audio\"),o=(f,h,A,k=\"\")=>`<button class=\"btn btn-ghost btn-icon ${k}\" type=\"button\" id=\"${f}\" title=\"${A}\" aria-label=\"${A}\">${g(h)}</button>`;e.innerHTML=`<div class=\"audio\">\n  <div class=\"audio-cover\">${i}</div>\n  <div class=\"audio-main\">\n    <div class=\"audio-name\" id=\"audio-name\"></div>\n    <input class=\"range\" id=\"audio-seek\" type=\"range\" min=\"0\" max=\"1000\" value=\"0\" step=\"1\" aria-label=\"Position\">\n    <div class=\"audio-time\"><span id=\"audio-now\">0:00</span><span id=\"audio-len\">0:00</span></div>\n    <div class=\"audio-btns\">\n      <span class=\"audio-keys\">${o(\"audio-prev\",\"prev\",\"Previous\")}${o(\"audio-back\",\"restart\",\"Back 10 seconds\")}${o(\"audio-play\",\"play\",\"Play\",\"big\")}${o(\"audio-fwd\",\"restart\",\"Forward 10 seconds\",\"flip\")}${o(\"audio-next\",\"next\",\"Next\")}</span>\n      <span class=\"audio-more\"><select id=\"audio-speed\" class=\"pill\" aria-label=\"Speed\" title=\"Speed\">${[.5,.75,1,1.25,1.5,2].map(f=>`<option value=\"${f}\"${f===1?\" selected\":\"\"}>${f}\\xD7</option>`).join(\"\")}</select>${g(\"volume\")}<input class=\"range\" id=\"audio-vol\" type=\"range\" min=\"0\" max=\"1\" step=\"0.02\" value=\"1\" aria-label=\"Volume\"></span>\n    </div>\n    <p class=\"film-note\" id=\"audio-error\" hidden>This browser can't play this file. Download it to listen.</p>\n    <audio id=\"audio\" preload=\"metadata\" src=\"${l(t)}\"></audio>\n  </div>\n</div><ol class=\"playlist\" id=\"playlist\" hidden></ol>`;const s=p(\"#audio\"),c=p(\"#audio-seek\"),m=p(\"#audio-vol\"),u=f=>f.name.replace(/\\.[^.]+$/,\"\");let y=[n],M=0,$=!1;const w=f=>f.style.setProperty(\"--fill\",(f.value-f.min)/(f.max-f.min)*100+\"%\"),j=()=>{p(\"#audio-name\").textContent=u(y[M]),p(\"#audio-prev\").disabled=!y[M-1],p(\"#audio-next\").disabled=!y[M+1],\"mediaSession\"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:u(y[M]),album:qe().pop()||\"\"}))},b=()=>{p(\"#playlist\").innerHTML=y.map((f,h)=>`<li><button type=\"button\" data-i=\"${h}\"${h===M?' aria-current=\"true\"':\"\"}>${g(h===M?\"play\":\"audio\",\"sm\")}<span>${l(u(f))}</span><span class=\"muted\">${l(Y(f.size))}</span></button></li>`).join(\"\")},d=f=>{y[f]&&(M=f,s.src=re(y[f].link),s.playbackRate=+p(\"#audio-speed\").value,p(\"#audio-error\").hidden=!0,history.replaceState(history.state,\"\",y[f].href),ie(y[f].name),p(\".viewer-head\").innerHTML=ln(y[f]),p(\".crumbs\").outerHTML=_t(),s.play().catch(()=>{}),j(),b())},_=()=>s.paused?s.play().catch(()=>{}):s.pause(),C=f=>{s.currentTime=Math.min(Math.max(0,s.currentTime+f),s.duration||0)},I=()=>{const f=s.currentTime,h=isFinite(s.duration)?s.duration:0;$||(c.value=h?f/h*1e3:0,w(c),p(\"#audio-now\").textContent=me(f)),p(\"#audio-len\").textContent=me(h),c.setAttribute(\"aria-valuetext\",`${me(f)} of ${me(h)}`)},x=()=>{const f=p(\"#audio-play\");f.innerHTML=g(s.paused?\"play\":\"pause\"),f.title=s.paused?\"Play\":\"Pause\",f.setAttribute(\"aria-label\",f.title)};[\"timeupdate\",\"loadedmetadata\",\"durationchange\"].forEach(f=>s.addEventListener(f,()=>{s.isConnected&&I()})),[\"play\",\"pause\"].forEach(f=>s.addEventListener(f,()=>{s.isConnected&&x()})),s.addEventListener(\"ended\",()=>d(M+1)),s.addEventListener(\"error\",()=>{s.isConnected&&s.getAttribute(\"src\")&&(p(\"#audio-error\").hidden=!1)}),c.addEventListener(\"input\",()=>{$=!0,w(c),p(\"#audio-now\").textContent=me(c.value/1e3*(s.duration||0))}),c.addEventListener(\"change\",()=>{$=!1,s.duration&&(s.currentTime=c.value/1e3*s.duration)}),m.value=localStorage.getItem(\"gdi-volume\")??1,s.volume=m.value,w(m),w(c),m.addEventListener(\"input\",()=>{s.volume=m.value,w(m),localStorage.setItem(\"gdi-volume\",m.value)}),p(\"#audio-speed\").addEventListener(\"change\",f=>{s.playbackRate=+f.target.value}),p(\"#audio-play\").addEventListener(\"click\",_),p(\"#audio-prev\").addEventListener(\"click\",()=>d(M-1)),p(\"#audio-next\").addEventListener(\"click\",()=>d(M+1)),p(\"#audio-back\").addEventListener(\"click\",()=>C(-10)),p(\"#audio-fwd\").addEventListener(\"click\",()=>C(10));const D=f=>{if(/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName)||f.ctrlKey||f.metaKey||f.altKey)return;const h={\" \":_,k:_,ArrowLeft:()=>C(-10),ArrowRight:()=>C(10)}[f.key];h&&(f.preventDefault(),h())};document.addEventListener(\"keydown\",D);const r={play:_,pause:_,previoustrack:()=>d(M-1),nexttrack:()=>d(M+1),seekbackward:()=>C(-10),seekforward:()=>C(10)},v=f=>{if(\"mediaSession\"in navigator)for(const[h,A]of Object.entries(r))try{navigator.mediaSession.setActionHandler(h,f?A:null)}catch{}};v(!0),ae(()=>{document.removeEventListener(\"keydown\",D),v(!1),s.pause(),s.removeAttribute(\"src\")}),j();const E=await He(\"audio\").catch(()=>[]);a!==O||E.length<2||(y=E,M=Math.max(0,y.findIndex(f=>f.name===n.name)),j(),b(),p(\"#playlist\").hidden=!1,p(\"#playlist\").addEventListener(\"click\",f=>{const h=f.target.closest(\"[data-i]\");h&&d(+h.dataset.i)}))}async function Xn(e,n,t,a){e.classList.add(\"media\"),e.innerHTML=`<figure class=\"image-view\">\n  <button class=\"nav-btn prev\" hidden title=\"Previous (\\u2190)\">${g(\"left\")}</button>\n  <img id=\"img\" src=\"${l(t)}&inline=true\" alt=\"${l(n.name)}\">\n  <button class=\"nav-btn next\" hidden title=\"Next (\\u2192)\">${g(\"right\")}</button>\n</figure>`,p(\"#img\").addEventListener(\"click\",u=>u.target.classList.toggle(\"zoom\"));let i=[];try{i=await He(\"image\")}catch{return}if(a!==O||i.length<2)return;const o=i.findIndex(u=>u.name===n.name),s=i[o-1],c=i[o+1];if(s){const u=p(\".nav-btn.prev\");u.hidden=!1,u.onclick=()=>q(s.href,!0)}if(c){const u=p(\".nav-btn.next\");u.hidden=!1,u.onclick=()=>q(c.href,!0)}const m=u=>{if(a!==O)return document.removeEventListener(\"keydown\",m);/INPUT|TEXTAREA/.test(document.activeElement?.tagName)||(u.key===\"ArrowLeft\"&&s&&q(s.href,!0),u.key===\"ArrowRight\"&&c&&q(c.href,!0))};document.addEventListener(\"keydown\",m),[s,c].forEach(u=>{u&&(new Image().src=re(u.link)+\"&inline=true\")})}function Yn(e,n,t){e.classList.add(\"media\"),e.innerHTML=`<iframe class=\"pdf\" src=\"${l(t)}&inline=true\" title=\"${l(n.name)}\"></iframe>`}async function Qn(e,n,t,a){if((+n.size||0)>2*1024*1024){e.innerHTML=ue(\"code\",\"File too large to preview\",\"Files over 2 MB must be downloaded.\");return}e.innerHTML='<div class=\"spinner\"></div>';try{const o=await fetch(dt(n.link));if(!o.ok)throw new Error(\"Could not load the file (\"+o.status+\")\");const s=await o.text();if(a!==O)return;const c=le(n);if(c===\"md\"||c===\"markdown\")e.innerHTML='<div class=\"markdown\" id=\"md\"></div>',await tn(p(\"#md\"),s);else{const m=s.replace(/\\r\\n?/g,`\n`).replace(/\\n$/,\"\").split(`\n`);e.innerHTML=`<pre class=\"code\"><code>${m.map(u=>`<span class=\"ln\">${l(u)||\" \"}</span>`).join(\"\")}</code></pre>`}}catch(o){a===O&&(e.innerHTML=Se(o))}}const Xe={entries:[],mount(){const e=document.createElement(\"details\");e.className=\"debug\",e.innerHTML=`<summary>${g(\"bug\",\"sm\")}Debug <span class=\"badge\" id=\"dbg-n\">0</span></summary><div id=\"dbg-log\"></div>`,document.body.appendChild(e);const n=window.fetch.bind(window);window.fetch=async(t,a)=>{const i=typeof t==\"string\"?t:t.url,o=performance.now();try{const s=await n(t,a);return Xe.add(s.ok?\"ok\":\"err\",`${a?.method||\"GET\"} ${i} \\u2192 ${s.status} (${Math.round(performance.now()-o)} ms)`),s}catch(s){throw Xe.add(\"err\",`${i} failed: ${s.message}`),s}},window.addEventListener(\"error\",t=>Xe.add(\"err\",t.message)),window.addEventListener(\"unhandledrejection\",t=>Xe.add(\"err\",String(t.reason)))},add(e,n){this.entries.push(`<div class=\"dbg ${e}\"><time>${new Date().toLocaleTimeString()}</time>${l(n)}</div>`);const t=p(\"#dbg-log\");t&&(t.innerHTML=this.entries.slice(-200).join(\"\"),t.scrollTop=t.scrollHeight);const a=p(\"#dbg-n\");a&&(a.textContent=this.entries.length)}},Jn=document.getElementById(\"app\"),At=[];function ae(e){At.push(e)}function Ie(){for(O++;At.length;)try{At.pop()()}catch{}z=Je(),at=[],Tt.disconnect(),Gt.disconnect(),ht(),ke(!1),yn();const e={home:en,list:jn,search:Cn,file:Dn};try{(e[z.page]||en)()}catch(n){oe().innerHTML=Se(n)}}function mn(){vn(),Ie()}document.readyState===\"loading\"?document.addEventListener(\"DOMContentLoaded\",mn):mn()})();\n","css":":root{--accent: #2e90d1;--radius: 14px;--radius-sm: 10px;--font: ui-sans-serif, system-ui, -apple-system, \"Segoe UI Variable Text\", \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif;--mono: ui-monospace, SFMono-Regular, Menlo, Consolas, \"Liberation Mono\", monospace;--ease: cubic-bezier(.2, .8, .2, 1);--bg: #fbfbfc;--surface: #ffffff;--surface-2: #f2f3f5;--surface-hover: #f5f6f7;--border: #e8e9ec;--text: #1d1f23;--muted: #6b6f77;--shadow: 0 1px 2px rgba(20, 22, 26, .04);--shadow-lg: 0 12px 32px rgba(20, 22, 26, .12);--topbar: rgba(251, 251, 252, .82);--accent-soft: color-mix(in srgb, var(--accent) 11%, transparent);--accent-text: color-mix(in srgb, var(--accent) 72%, #000);color-scheme:light}:root[data-theme=dark]{--bg: #1b1c1f;--surface: #232528;--surface-2: #2b2d31;--surface-hover: #27292d;--border: #34373c;--text: #eeeff1;--muted: #a3a7ae;--shadow: 0 1px 2px rgba(0, 0, 0, .16);--shadow-lg: 0 14px 36px rgba(0, 0, 0, .34);--topbar: rgba(27, 28, 31, .82);--accent-soft: color-mix(in srgb, var(--accent) 20%, transparent);--accent-text: color-mix(in srgb, var(--accent) 62%, #fff);color-scheme:dark}*,*:before,*:after{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;min-height:100vh;display:flex;flex-direction:column;font:14px/1.5 var(--font);color:var(--text);background:var(--bg);-webkit-font-smoothing:antialiased}#app{display:contents}a{color:inherit;text-decoration:none}button,input,select{font:inherit;color:inherit}h1,h2,h3{margin:0;letter-spacing:-.01em}[hidden]{display:none!important}.muted{color:var(--muted)}.container{width:100%;max-width:1360px;margin:0 auto;padding:0 24px}main.container{flex:1;padding-top:24px;padding-bottom:40px}::selection{background:var(--accent-soft)}.i{width:18px;height:18px;flex:none}.i.sm{width:15px;height:15px}[class*=t-].i,.tile-media{color:var(--muted)}.i.t-folder{color:var(--accent)}.t-folder path{fill:color-mix(in srgb,var(--accent) 16%,transparent)}.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--text);font-weight:500;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s,transform .1s,box-shadow .15s}.btn:hover{background:var(--surface-hover)}.btn:active{transform:translateY(1px)}:is(a,button,input,select,summary):focus-visible{outline:2px solid var(--accent);outline-offset:2px}.btn:disabled{opacity:.6;cursor:progress}.btn-primary{background:var(--text);border-color:transparent;color:var(--bg)}.btn-primary:hover{background:color-mix(in srgb,var(--text) 86%,var(--bg))}.btn-ghost{background:transparent;border-color:transparent}.btn-ghost:hover{background:var(--surface-2)}.btn-ghost.active{background:color-mix(in srgb,var(--text) 13%,var(--surface));color:var(--text)}.btn-icon{width:36px;padding:0}.btn-sm{height:32px;padding:0 10px;font-size:13px}.btn-sm.btn-icon{width:32px}.btn-block{width:100%}.input,.field input{width:100%;height:40px;padding:0 12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);outline:none;transition:border-color .15s,box-shadow .15s}.input:focus,.field input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}.check{width:16px;height:16px;margin:0;accent-color:var(--accent);cursor:pointer}kbd{font:500 11px var(--mono);padding:2px 6px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);color:var(--muted)}.topbar{position:relative;z-index:30;background:var(--topbar);transition:background .2s;backdrop-filter:saturate(180%) blur(14px);-webkit-backdrop-filter:saturate(180%) blur(14px)}body.fixed-header .topbar{position:sticky;top:0}.topbar-inner{max-width:1360px;margin:0 auto;height:64px;padding:0 24px;display:flex;align-items:center;gap:12px}.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15.5px;min-width:0;flex:none}.brand-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}.brand-mark{width:30px;height:30px;border-radius:9px;flex:none;background:var(--accent);position:relative}.brand-mark:after{content:\"\";position:absolute;inset:8px 7px;border-radius:3px;background:#fffffff2;clip-path:polygon(0 0,40% 0,52% 18%,100% 18%,100% 100%,0 100%)}.search{flex:1;max-width:520px;margin-left:auto;position:relative;display:flex;align-items:center;height:40px;padding:0 10px 0 12px;gap:8px;border:1px solid transparent;border-radius:12px;background:var(--surface-2);transition:border-color .15s,box-shadow .15s,background .15s}.search:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft);background:var(--surface)}.search>.i{color:var(--muted)}.search input{flex:1;min-width:0;border:0;outline:0!important;background:transparent;height:100%}.search input::-webkit-search-cancel-button{display:none}.search:focus-within kbd{display:none}.top-actions{display:flex;align-items:center;gap:4px}.drive-btn{max-width:240px}.drive-name{overflow:hidden;text-overflow:ellipsis}.progress{position:absolute;left:0;bottom:-1px;height:2px;width:0;background:var(--accent);opacity:0;transition:opacity .3s}.progress.on{opacity:1;width:100%;animation:progress 1.2s var(--ease) infinite}@keyframes progress{0%{transform:scaleX(0);transform-origin:left}50%{transform:scaleX(1);transform-origin:left}51%{transform-origin:right}to{transform:scaleX(0);transform-origin:right}}.menu{position:relative}.menu-pop{visibility:hidden;position:absolute;top:calc(100% + 6px);left:0;min-width:220px;max-height:60vh;overflow:auto;padding:6px;border:1px solid var(--border);border-radius:12px;background:var(--surface);box-shadow:var(--shadow-lg);opacity:0;transform:translateY(-4px) scale(.98);pointer-events:none;transition:opacity .15s,transform .15s var(--ease),visibility .15s;z-index:40}.menu-pop.right{left:auto;right:0}.menu.open .menu-pop{visibility:visible;opacity:1;transform:none;pointer-events:auto}.menu-item{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:0;border-radius:8px;background:none;text-align:left;white-space:nowrap;cursor:pointer}.menu-item .i{color:var(--muted)}.menu-item small{margin-left:auto;padding-left:16px;color:var(--muted);font-size:12px}.menu-sep{margin:6px 4px;border:0;border-top:1px solid var(--border)}.menu-item:hover{background:var(--surface-2)}.menu-item.active{background:var(--accent-soft);color:var(--accent-text)}.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow)}.crumbs{display:flex;align-items:center;flex-wrap:wrap;gap:2px;margin-bottom:14px;font-size:13.5px}.crumb{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:8px;color:var(--muted);max-width:260px}.crumb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}a.crumb:hover{background:var(--surface-2);color:var(--text)}.crumb.current{color:var(--text);font-weight:600}.crumbs .sep{width:14px;height:14px;color:var(--muted);opacity:.6}.hero{padding:40px 0 26px}.hero h1{font-size:clamp(26px,3.4vw,34px);font-weight:650;letter-spacing:-.022em}.hero p{margin:6px 0 0}.drive-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.drive-card{display:flex;align-items:center;gap:14px;padding:18px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow);transition:transform .18s var(--ease),border-color .18s,box-shadow .18s}.drive-card:hover{background:var(--surface-hover)}.drive-card-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:var(--accent-soft);color:var(--accent-text)}.drive-card-icon .i{width:22px;height:22px}.drive-card-name{flex:1;font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.drive-card .chev{color:var(--muted);transition:transform .18s}.drive-card:hover .chev{transform:translate(3px);color:var(--accent)}.page-head{margin:6px 0 16px}.page-head h1{font-size:22px;font-weight:700}.toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}.toolbar-right{display:flex;align-items:center;gap:8px}.filter{display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;flex:1;max-width:320px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.filter:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}.filter .i{color:var(--muted)}.filter input{border:0;outline:0!important;background:transparent;flex:1;min-width:0}.count{font-size:13px;white-space:nowrap}.select{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 4px 0 10px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--muted)}.select select{border:0;background:transparent;outline:0;height:100%;color:var(--text);cursor:pointer;padding-right:4px}.select select option{background:var(--surface)}.segmented{display:inline-flex;padding:2px;gap:2px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.segmented .btn{height:30px;width:32px;border-radius:7px}.listing:not(.list) .list-head{display:none}.list-head button{display:inline-flex;align-items:center;gap:4px;padding:6px 0;border:0;background:none;color:inherit;cursor:pointer}.list-head button:hover,.list-head button.on{color:var(--text)}.list-head button .i{opacity:0;transition:transform .15s}.list-head button.on .i{opacity:1}.list-head button.on.up .i{transform:rotate(180deg)}.list-head .col-size{justify-content:flex-end}.list-head,.row{display:grid;grid-template-columns:22px minmax(0,1fr) 90px 110px 76px;align-items:center;gap:12px 18px;padding:0 12px}.list-head{height:38px;font-size:12.5px;color:var(--muted);border-bottom:1px solid var(--border)}.row{min-height:58px;border-bottom:1px solid color-mix(in srgb,var(--border) 65%,transparent);transition:background .12s;content-visibility:auto;contain-intrinsic-size:auto 58px}.row:hover{background:var(--surface-hover)}.row.selected{background:var(--accent-soft)}.row-name{display:flex;align-items:center;gap:12px;min-width:0;padding:11px 0;font-weight:500}.row-name span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row-icon{position:relative;display:grid;place-items:center;width:52px;height:34px;flex:none;border-radius:6px;overflow:hidden}.row-icon.pic{background:var(--surface-2)}.row-icon .i{width:20px;height:20px}.row-icon img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.col-size,.col-date{font-size:13px;white-space:nowrap}.col-size{text-align:right}.row-acts{display:flex;justify-content:flex-end;gap:2px;opacity:0;transition:opacity .12s}.row:hover .row-acts,.row:focus-within .row-acts{opacity:1}.act{width:32px;height:32px;color:var(--muted)}.act:hover{color:var(--text)}.listing.grid #items,.folder-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:22px 18px;padding-top:4px}.folder-grid{margin-bottom:28px}.posters{display:grid;grid-template-columns:repeat(auto-fill,minmax(156px,1fr));gap:26px 20px;padding-top:4px}.other-files{margin:36px 0 8px;font-size:16px;font-weight:600}.tile{position:relative;display:flex;flex-direction:column;min-width:0;padding:0;border:0;background:none;text-align:left}.item.tile,.posters .tile{content-visibility:auto;contain-intrinsic-size:auto 250px}.posters .tile,.item.tile{overflow:visible}.tile.poster .tile-media{aspect-ratio:2 / 3}.tile.wide .tile-media{aspect-ratio:16 / 9}.tile-tag{position:absolute;top:8px;left:8px;padding:2px 7px;border-radius:6px;background:#141518bd;color:#fff;font-size:11.5px;font-weight:600}.tile-seen{position:absolute;top:8px;right:8px;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff}.tile-seen .i,.tile-media .tile-seen .i{width:13px;height:13px;stroke-width:3;opacity:1}.tile-x{position:absolute;top:8px;right:8px;display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;background:#141518bd;color:#fff;cursor:pointer;opacity:0;transition:opacity .15s}.tile-x .i{width:15px;height:15px}.tile:hover .tile-x,.tile-x:focus-visible{opacity:1}.bar{position:absolute;left:0;right:0;bottom:0;height:4px;background:#ffffff4d;overflow:hidden}.bar i{display:block;height:100%;background:var(--accent)}.rating{display:inline-flex;align-items:center;gap:4px;margin-left:8px}.rating .i,.imdb .i{width:13px;height:13px;fill:#e8a917;stroke:none}.tile-media{position:relative;display:grid;place-items:center;aspect-ratio:16 / 10;border-radius:12px;background:var(--surface-2);overflow:hidden;transition:filter .18s}.tile.selected .tile-media{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--accent)}.tile-media>.i{width:34px;height:34px;opacity:.8}.tile-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:filter .2s;animation:appear .3s}@keyframes appear{0%{opacity:0}}.tile:hover .tile-media img{filter:brightness(.82)}.tile-play{position:absolute;display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:#141518b8;color:#fff;opacity:0;transition:opacity .18s}.tile:hover .tile-play,.tile:focus-within .tile-play{opacity:1}.tile-play .i{width:17px;height:17px;fill:#fff;margin-left:2px}.tile-body{display:grid;grid-template-columns:minmax(0,1fr);gap:2px;padding:9px 2px 0}.tile.poster .tile-name,.tile.wide .tile-name{-webkit-line-clamp:1}.tile-name{font-weight:500;font-size:13.5px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}.tile.folder{flex-direction:row;align-items:center;background:var(--surface);border:1px solid var(--border);border-radius:12px}.tile.folder:hover{background:var(--surface-hover)}.tile.folder{align-self:start}.tile.folder+.tile:not(.folder){grid-column-start:1}.tile.folder .tile-media{aspect-ratio:auto;width:40px;height:40px;margin:11px 0 11px 12px;border-radius:10px;background:transparent;flex:none}.tile.folder .tile-media>.i{width:24px;height:24px;opacity:1}.tile.folder .tile-body{flex:1;min-width:0;padding:10px 12px 10px 8px}.tile-meta{font-size:12px;color:var(--muted);min-height:18px}.tile-acts{position:absolute;top:8px;right:8px;display:flex;gap:4px;opacity:0;transition:opacity .15s}.tile:hover .tile-acts,.tile:focus-within .tile-acts{opacity:1}.tile-acts .act{background:var(--surface);box-shadow:var(--shadow);color:var(--text)}.tile .check{position:absolute;top:10px;left:10px;z-index:2;width:18px;height:18px;opacity:0;transition:opacity .15s}.tile:hover .check,.tile .check:checked,.tile .check:focus-visible{opacity:1}.empty{display:flex;flex-direction:column;align-items:center;text-align:center;padding:56px 20px;gap:8px;color:var(--muted);grid-column:1 / -1}.empty .i{width:40px;height:40px;opacity:.6;margin-bottom:6px}.empty h3{color:var(--text);font-size:16px}.empty p{margin:0 0 8px;max-width:420px}.skeleton{display:contents}.sk-row{display:grid;grid-template-columns:22px 1fr 100px 130px;gap:12px;align-items:center;height:56px;padding:0 12px}.sk-row span{height:12px;border-radius:6px;background:linear-gradient(90deg,var(--surface-2),var(--surface-hover),var(--surface-2));background-size:200% 100%;animation:shimmer 1.2s linear infinite}.sk-row span:first-child{width:20px;height:20px}.listing.grid .sk-row{display:block;height:auto;aspect-ratio:16 / 10;border-radius:12px;padding:0;overflow:hidden}.listing.grid .sk-row span{display:block;height:100%;width:100%;border-radius:0}.listing.grid .sk-row span+span{display:none}.listing.poster .skeleton{display:grid;grid-template-columns:repeat(auto-fill,minmax(156px,1fr));gap:26px 20px;margin-top:26px}.listing.poster .sk-row{display:block;height:auto;aspect-ratio:2 / 3;border-radius:12px;padding:0;overflow:hidden}.listing.poster .sk-row span{display:block;height:100%;width:100%;border-radius:0}.listing.poster .sk-row span+span{display:none}@keyframes shimmer{to{background-position:-200% 0}}.spinner{width:28px;height:28px;margin:48px auto;border-radius:50%;border:3px solid var(--border);border-top-color:var(--accent);animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}.password-form{display:flex;flex-direction:column;align-items:center;gap:12px;padding:48px 20px;max-width:340px;margin:0 auto;text-align:center}.password-form>.i{width:34px;height:34px;color:var(--accent)}.alert{padding:10px 12px;border-radius:var(--radius-sm);font-size:13.5px}.alert-error{background:color-mix(in srgb,#ef4444 12%,transparent);color:#ef4444;border:1px solid color-mix(in srgb,#ef4444 30%,transparent)}.markdown{padding:22px 26px;margin:0 0 14px;line-height:1.7;overflow-wrap:anywhere}#readme-md{margin:14px 0 0}.markdown>:first-child{margin-top:0}.markdown>:last-child{margin-bottom:0}.markdown h1,.markdown h2,.markdown h3{margin:1.2em 0 .5em}.markdown a{color:var(--accent-text);text-decoration:underline;text-underline-offset:2px}.markdown img{max-width:100%;border-radius:8px}.markdown code{font-family:var(--mono);font-size:.9em;padding:2px 6px;border-radius:6px;background:var(--surface-2)}.markdown pre{padding:14px;border-radius:10px;background:var(--surface-2);overflow:auto}.markdown pre code{padding:0;background:none}.markdown blockquote{margin:0;padding-left:14px;border-left:3px solid var(--border);color:var(--muted)}.markdown table{border-collapse:collapse}.markdown th,.markdown td{border:1px solid var(--border);padding:6px 10px}.viewer{overflow:hidden}.viewer-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 20px;border-bottom:1px solid var(--border);flex-wrap:wrap}.viewer-title{display:flex;align-items:center;gap:14px;min-width:0;flex:1 1 320px}.viewer-title>.i{width:24px;height:24px}.viewer-title>div{min-width:0}.viewer-title h1{font-size:17px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.viewer-title p{margin:2px 0 0;font-size:13px}.viewer-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.viewer-body{padding:20px}.viewer-body.media{padding:0}.video,.video-js,.art-box{display:block;width:100%;aspect-ratio:16 / 9;background:#000}.plyr{--plyr-color-main: var(--accent)}.image-view{position:relative;margin:0;display:grid;place-items:center;min-height:300px;background:repeating-conic-gradient(#0000 0 25%,color-mix(in srgb,var(--text) 3%,transparent) 0 50%) 0 0 / 22px 22px,var(--surface-2)}.image-view img{display:block;max-width:100%;max-height:78vh;object-fit:contain;cursor:zoom-in}.image-view img.zoom{max-height:none;cursor:zoom-out}.nav-btn{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;display:grid;place-items:center;background:#1415188c;color:#fff;cursor:pointer;backdrop-filter:blur(6px);transition:background .15s}.nav-btn:hover{background:#141518cc}.nav-btn.prev{left:14px}.nav-btn.next{right:14px}.pdf{display:block;width:100%;height:80vh;border:0;background:#fff}.code{margin:0;max-height:75vh;overflow:auto;font:13px/1.6 var(--mono);background:var(--surface-2);border-radius:10px;padding:14px 0;counter-reset:ln}.code .ln{display:block;padding:0 16px 0 0;white-space:pre}.code .ln:before{counter-increment:ln;content:counter(ln);display:inline-block;width:48px;padding-right:14px;margin-right:14px;text-align:right;color:var(--muted);opacity:.6;border-right:1px solid var(--border);user-select:none}.audio{display:flex;align-items:center;gap:32px;padding:12px 8px}.audio-cover{width:200px;height:200px;flex:none;display:grid;place-items:center;border-radius:14px;overflow:hidden;background:var(--surface-2);color:var(--muted)}.audio-cover .i{width:56px;height:56px;stroke-width:1.3}.audio-cover img{width:100%;height:100%;object-fit:cover}.audio-main{flex:1;min-width:0}.audio-name{font-weight:600;font-size:22px;letter-spacing:-.012em;margin-bottom:18px;overflow-wrap:anywhere}.audio-time{display:flex;justify-content:space-between;margin-top:4px;font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums}.audio-btns{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:12px;flex-wrap:wrap}.audio-keys,.audio-more{display:flex;align-items:center;gap:8px}.audio-keys .btn{width:42px;height:42px;border-radius:50%}.audio-keys .btn:disabled{opacity:.35;cursor:default}.audio-keys .big{width:56px;height:56px;margin:0 6px;background:var(--text);color:var(--bg)}.audio-keys .big:hover{background:color-mix(in srgb,var(--text) 86%,var(--bg))}.audio-keys .big .i{width:21px;height:21px;fill:currentColor}.audio-keys .flip .i{transform:scaleX(-1)}.audio-more{color:var(--muted)}.audio-more .range{width:96px}.pill{height:32px;padding:0 8px;border:1px solid var(--border);border-radius:9px;background:var(--surface);color:var(--text)}.range{-webkit-appearance:none;appearance:none;width:100%;height:20px;margin:0;background:none;cursor:pointer}.range::-webkit-slider-runnable-track{height:5px;border-radius:5px;background:linear-gradient(var(--accent),var(--accent)) 0 / var(--fill, 0) 100% no-repeat,var(--surface-2)}.range::-moz-range-track{height:5px;border-radius:5px;background:linear-gradient(var(--accent),var(--accent)) 0 / var(--fill, 0) 100% no-repeat,var(--surface-2)}.range::-webkit-slider-thumb{-webkit-appearance:none;width:15px;height:15px;margin-top:-5px;border-radius:50%;background:var(--accent)}.range::-moz-range-thumb{width:15px;height:15px;border:0;border-radius:50%;background:var(--accent)}.playlist{list-style:none;margin:24px 0 0;padding:0;max-height:420px;overflow:auto;border-top:1px solid var(--border)}.playlist button{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;padding:12px 10px;border:0;border-bottom:1px solid color-mix(in srgb,var(--border) 65%,transparent);background:none;text-align:left;cursor:pointer}.playlist button span:nth-child(2){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.playlist button:hover{background:var(--surface-hover)}.playlist button[aria-current]{color:var(--accent-text);font-weight:600}body:has(.has-art){overflow-x:clip}body:has(.has-art):not(.scrolled) .topbar{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}body:has(.has-art):not(.scrolled) .topbar-inner>:is(.btn,.menu>.btn){background:color-mix(in srgb,var(--surface) 82%,transparent)}.hero-film{position:relative;padding-bottom:36px}#hero .hero-film{padding-bottom:28px}#hero .hero-art{top:-132px;height:calc(100% + 132px)}.hero-art{position:absolute;z-index:-1;top:-92px;left:50%;width:100vw;height:calc(100% + 92px);min-height:520px;transform:translate(-50%);overflow:hidden;pointer-events:none}.hero-art img{position:absolute;top:0;right:0;width:max(66%,900px);max-width:100%;height:100%;object-fit:cover;object-position:50% 20%;animation:appear .5s;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-image:linear-gradient(90deg,transparent 6%,rgba(0,0,0,.28) 40%,#000 84%),linear-gradient(#000 55%,transparent);-webkit-mask-composite:source-in;mask-image:linear-gradient(90deg,transparent 6%,rgba(0,0,0,.28) 40%,#000 84%),linear-gradient(#000 55%,transparent);mask-composite:intersect}.hero-main{display:grid;grid-template-columns:236px minmax(0,1fr);gap:40px;align-items:end;padding-top:clamp(20px,7vh,84px)}.hero-main.wide{grid-template-columns:minmax(0,460px) minmax(0,1fr);align-items:center;padding-top:clamp(12px,4vh,40px)}.hero-poster{position:relative;display:grid;place-items:center;aspect-ratio:2 / 3;border-radius:14px;overflow:hidden;background:var(--surface-2);color:var(--muted);box-shadow:var(--shadow-lg)}.hero-main.wide .hero-poster{aspect-ratio:16 / 9}.hero-poster>.i{width:44px;height:44px;stroke-width:1.3}.hero-poster:has(.film-play)>.i{opacity:0}.hero-poster img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:appear .3s}.hero-poster.loading{background:linear-gradient(90deg,var(--surface-2),var(--surface-hover),var(--surface-2));background-size:200% 100%;animation:shimmer 1.2s linear infinite}.hero-poster.loading .film-play{opacity:0}.film-play{position:absolute;display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:#141518a8;color:#fff;transition:transform .2s var(--ease),background .2s}.film-play .i{width:23px;height:23px;fill:#fff;margin-left:3px}.hero-poster:hover .film-play{transform:scale(1.06);background:#141518e0}.hero-text{max-width:760px}.hero-film h1{font-size:clamp(28px,3.6vw,46px);font-weight:680;letter-spacing:-.028em;line-height:1.08;overflow-wrap:anywhere;text-wrap:balance}.hero-sub{margin:8px 0 0;font-size:18px;font-weight:500}.hero-facts{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:14px 0 0;font-size:14.5px}.imdb{display:inline-flex;align-items:center;gap:5px;font-weight:600}.imdb .i{width:16px;height:16px}.imdb b{font-size:12px;font-weight:600;color:var(--muted)}.imdb:hover b{color:var(--text);text-decoration:underline}.tag{font-weight:600;font-size:12px;padding:1px 7px;border:1px solid color-mix(in srgb,var(--text) 32%,transparent);border-radius:5px}.hero-genres{margin:8px 0 0;color:var(--muted)}.hero-plot{margin:14px 0 0;font-size:15.5px;line-height:1.62;text-wrap:pretty}.versions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:20px}.versions>span{color:var(--muted);margin-right:4px}.chip{display:inline-flex;align-items:baseline;gap:7px;padding:6px 12px;border:1px solid var(--border);border-radius:9px;background:var(--surface);font-weight:600;font-size:13.5px}.chip small{font-weight:400;font-size:12px;color:var(--muted)}.chip:hover{background:var(--surface-hover)}.chip.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}.film-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}.film-actions:empty{display:none}.film-actions>.btn,.film-actions>.menu>.btn{height:44px;border-radius:11px}.film-actions .btn-icon{width:44px}.film-actions .btn-primary{padding:0 26px;font-weight:600}.film-actions .btn-primary.play .i{fill:currentColor;width:15px;height:15px}.toggle.on{color:var(--accent-text);border-color:var(--accent)}.toggle.on .i{fill:var(--accent-soft)}.toggle.on[data-do=seen] .i{fill:none;stroke-width:2.8}.hero-left{display:flex;align-items:center;gap:12px;margin:16px 0 0;font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}.hero-left .bar{position:relative;width:200px;border-radius:4px;background:color-mix(in srgb,var(--text) 16%,transparent)}.film-note{margin:12px 0 0;font-size:13px;color:var(--muted)}.film-info{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:28px 56px;margin:8px 0 44px;padding-top:28px;border-top:1px solid var(--border)}.film-info h2,.row-head h2{font-size:18px;font-weight:620}.film-info dl{display:grid;grid-template-columns:92px minmax(0,1fr);gap:9px 16px;margin:14px 0 0}.film-info dt{color:var(--muted)}.film-info dd{margin:0;overflow-wrap:anywhere}.row-section{margin-bottom:36px}.row-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;min-height:32px}.fits .row-nav{display:none}.film-row{display:grid;grid-auto-flow:column;grid-auto-columns:156px;justify-content:start;gap:18px;overflow-x:auto;padding:4px;margin:-4px;scroll-snap-type:x proximity;scroll-padding:4px;scrollbar-width:none}.film-row::-webkit-scrollbar{display:none}.film-row:has(.wide){grid-auto-columns:264px}.film-row .tile{scroll-snap-align:start}.episodes{display:grid}.ep{display:grid;grid-template-columns:216px minmax(0,1fr);gap:22px;align-items:center;padding:14px 12px;margin:0 -12px;border-radius:14px}.ep+.ep{border-top:1px solid color-mix(in srgb,var(--border) 65%,transparent)}.ep:hover,.ep:hover+.ep{border-top-color:transparent}.ep:hover{background:var(--surface-hover)}.ep.current{background:var(--surface-2)}.ep .tile-media{aspect-ratio:16 / 9}.ep:hover .tile-play{opacity:1}.ep-text{display:grid;gap:3px}.ep-text b{font-size:15.5px;font-weight:600}.ep-text .muted{font-size:13px}.ep-plot{margin-top:5px;max-width:78ch;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.modal{width:min(720px,calc(100vw - 32px));max-height:calc(100vh - 48px);padding:26px;border:1px solid var(--border);border-radius:18px;background:var(--surface);color:var(--text);box-shadow:var(--shadow-lg)}.modal::backdrop{background:#0a0b0d9e}.modal h2{font-size:20px;padding-right:44px}.modal code{font:12.5px var(--mono)}.modal-x{position:absolute;top:14px;right:14px;z-index:2}.modal.trailer{width:min(1100px,calc(100vw - 32px),calc((100vh - 48px) * 16 / 9));padding:0;overflow:visible;border:0;background:#000}.modal.trailer iframe{display:block;width:100%;aspect-ratio:16 / 9;border:0;border-radius:17px}.modal.trailer .modal-x{top:-46px;right:0;color:#fff}.match-form{display:flex;gap:8px;margin:16px 0}.match-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:16px 14px;min-height:180px}.match-list .tile{cursor:pointer}.match-list>.spinner{grid-column:1 / -1}.match-end{display:flex;gap:8px;margin-top:18px}body.theater-on{overflow:hidden}body.theater-on .topbar,body.theater-on .footer,body.theater-on .quota{display:none}.theater{position:fixed;inset:0;z-index:80;background:#000;color:#fff}.theater>.stage{position:absolute;inset:0;display:grid;isolation:isolate}.theater>.stage>*{grid-area:1 / 1;min-width:0;min-height:0}.theater .art-box,.theater .video,.theater .video-js,.theater .plyr,.theater .plyr__video-wrapper,.theater .dplayer{width:100%;height:100%;aspect-ratio:auto;max-height:none}.theater .spinner{place-self:center;border-color:#fff3;border-top-color:#fff}.theater .empty{align-self:center;color:#c9ccd1}.theater .empty h3{color:#fff}.theater-top{position:absolute;z-index:5;inset:0 0 auto;display:flex;align-items:center;gap:10px;padding:18px 22px 46px;background:linear-gradient(rgba(0,0,0,.7),transparent);pointer-events:none;transition:opacity .25s}.theater-top .btn{pointer-events:auto;color:#fff;width:42px;height:42px;border-radius:50%}.theater-top .btn:hover{background:#ffffff24}.theater-top .btn .i{width:24px;height:24px}.theater-top span{font-size:18px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.seek-note{position:absolute;z-index:7;top:50%;padding:12px 18px;border-radius:12px;background:#141518bd;color:#fff;font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;pointer-events:none;opacity:0;transform:translateY(-50%);transition:opacity .15s}.seek-note.show{opacity:1}.seek-note.left{left:14%}.seek-note.right{right:14%}.theater-top span{flex:1}.theater-quality{pointer-events:auto;height:38px;padding:0 10px;border:0;border-radius:10px;background:#ffffff29;color:#fff;cursor:pointer}.theater-quality option{color:#111;background:#fff}.theater>.gp{z-index:6}.theater>.gp-float{position:absolute;inset:auto 24px 84px auto}.theater.idle{cursor:none}.theater.idle .theater-top{opacity:0}.theater.idle .theater-top .btn{pointer-events:none}.selbar{position:fixed;left:50%;bottom:22px;transform:translate(-50%);z-index:50;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 16px;border:1px solid var(--border);border-radius:14px;background:var(--surface);box-shadow:var(--shadow-lg);animation:pop .2s var(--ease)}.selbar #sel-count{font-weight:600;font-size:13.5px}@keyframes pop{0%{opacity:0;transform:translate(-50%,8px)}}#toasts{position:fixed;right:20px;bottom:20px;z-index:60;display:flex;flex-direction:column;gap:8px}.toast{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:var(--text);color:var(--bg);font-weight:500;box-shadow:var(--shadow-lg);animation:toast-in .25s var(--ease)}.toast.ok .i{color:#22c55e}.toast.error .i{color:#ef4444}.toast.out{opacity:0;transform:translateY(6px);transition:.25s}@keyframes toast-in{0%{opacity:0;transform:translateY(8px)}}.quota{margin:0 0 20px;font-size:12.5px;color:var(--muted)}.quota-bar{height:6px;margin-top:6px;border-radius:6px;background:var(--surface-2);overflow:hidden}.quota-bar span{display:block;height:100%;background:var(--accent);border-radius:inherit;transition:width .5s var(--ease)}.quota.warn .quota-bar span{background:#ef4444}.footer{font-size:12.5px;color:var(--muted)}body.fixed-footer .footer{position:sticky;bottom:0;background:var(--topbar);backdrop-filter:blur(14px)}.footer-inner{display:flex;justify-content:space-between;gap:12px;padding-top:18px;padding-bottom:18px;flex-wrap:wrap}.footer a:hover{color:var(--text)}.debug{position:fixed;left:16px;bottom:16px;z-index:55;max-width:min(640px,calc(100vw - 32px));background:#0d1117;color:#c9d1d9;border:1px solid #30363d;border-radius:12px;font:12px var(--mono);box-shadow:var(--shadow-lg)}.debug summary{display:flex;align-items:center;gap:8px;padding:8px 12px;cursor:pointer;list-style:none}.debug .badge{background:#1f6feb;color:#fff;border-radius:10px;padding:0 7px}#dbg-log{max-height:280px;overflow:auto;padding:0 12px 10px}.dbg{padding:3px 0;border-top:1px solid #21262d;word-break:break-all}.dbg time{color:#6e7681;margin-right:8px}.dbg.err{color:#ff7b72}.dbg.ok{color:#7ee787}body.auth{display:grid;place-items:center;padding:24px}.auth-card{width:100%;max-width:380px;padding:32px 28px;background:var(--surface);border:1px solid var(--border);border-radius:18px;display:flex;flex-direction:column;gap:16px}.auth-card.center{text-align:center;align-items:center}.auth-card h1{font-size:20px}.auth-card.setup{max-width:480px}.auth-card.setup ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}.auth-card.setup ul span{display:block;font-size:13px}.auth-card.setup code{font-weight:600}.auth-card.setup ol{margin:0;padding-left:20px;font-size:14px;line-height:1.7}.auth-card p{margin:0}.auth-brand{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}.auth-brand .brand-mark{width:44px;height:44px;border-radius:13px}.auth-brand .brand-mark:after{inset:12px 10px}.auth-brand p{color:var(--muted)}.stack{display:flex;flex-direction:column;gap:12px}.field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:500}.divider{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12px}.divider:before,.divider:after{content:\"\";flex:1;height:1px;background:var(--border)}@media(max-width:860px){.hero-main{grid-template-columns:168px minmax(0,1fr);gap:26px;align-items:start}.hero-main.wide{grid-template-columns:minmax(0,1fr)}.hero-main.wide .hero-poster{max-width:560px}.ep{grid-template-columns:168px minmax(0,1fr);gap:16px}.list-head,.row{grid-template-columns:22px minmax(0,1fr) 80px 72px}.col-date,.list-head .col-date{display:none}.row-acts{opacity:1}.row-acts .act:not([data-act]){display:none}.drive-btn .drive-name,.search kbd{display:none}}@media(max-width:600px){.container,.topbar-inner{padding-left:16px;padding-right:16px}.row,.list-head{padding:0 4px}.brand-name{display:none}.list-head,.row{grid-template-columns:22px minmax(0,1fr) 40px;gap:8px}.list-head :is(.col-size,.col-date),.row .col-size{display:none}.toolbar .filter{max-width:none;flex-basis:100%}.toolbar-right{width:100%;justify-content:space-between}.count{display:none}.listing.grid #items{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 12px}.posters,.listing.poster .skeleton{grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 12px}.hero-art{height:360px;min-height:0}.hero-art img{width:100%;opacity:.75;-webkit-mask-image:linear-gradient(rgba(0,0,0,.3) 28%,#000 52%,transparent);mask-image:linear-gradient(rgba(0,0,0,.3) 28%,#000 52%,transparent)}.has-art .crumbs>*{color:var(--text)}.hero-main{grid-template-columns:minmax(0,1fr);gap:20px;padding-top:96px}.hero-main.wide{padding-top:4px}.hero-main:not(.wide) .hero-poster{width:132px}.ep{grid-template-columns:128px minmax(0,1fr);gap:14px;align-items:start}.ep-plot{grid-column:1 / -1}.row-nav{display:none}.tile-x{opacity:1}.modal{padding:20px}.audio-btns{justify-content:center}.tile-acts{opacity:1}.viewer-head{padding:14px}.viewer-actions{width:100%}.viewer-actions .btn-primary{flex:1}.audio{flex-direction:column;text-align:center}.film-actions .play{flex:1 0 100%}.film-row{grid-auto-columns:124px;gap:14px}.film-row:has(.wide){grid-auto-columns:220px}.pdf{height:70vh}}@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01ms!important;transition-duration:.01ms!important}}\n"}; // embedded UI, built 2026-12-31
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
