// GDI Generator Worker
// Generates a configured, paste-ready worker.js for Google Drive Index.
// Build with `npm run build` → dist/generator.js (the worker template is embedded).

const GDI_VERSION = '3.1.0'; // set by the build script
const GDI_BUILD = '34023b6'; // set by the build script
const WORKER_TEMPLATE = "// Google Drive Index (GDI) v3.1.0 · build 34023b6\n// A serverless Google Drive directory listing for Cloudflare Workers.\n//\n// The built file (dist/worker.js) is self-contained: the web UI is embedded, so you can\n// paste it straight into the Cloudflare dashboard. Edit the config below, or generate a\n// ready-made file with the generator (generator/worker.js).\n//\n// Values written as env('NAME', fallback) can also come from Worker variables/secrets\n// (Settings → Variables) or, for local development, from the .dev.vars file.\n\nimport { env as bindings } from 'cloudflare:workers';\n\nconst env = (name, fallback) => {\n  const v = bindings[name];\n  return v !== undefined && v !== null && v !== '' && v !== 'replace-me' ? v : fallback; // placeholder set by scripts/deploy.js\n};\nconst envBool = (name, fallback) => {\n  const v = env(name, undefined);\n  return v === undefined ? fallback : v === true || String(v).toLowerCase() === 'true';\n};\n\n// ============================================================================\n// CONFIGURATION\n// ============================================================================\n\nconst environment = 'production'; // 'production' | 'development' (development logs more and shows the debug panel option)\n\n// Service accounts: add one or more key objects ({...}, {...}); a random one is used per isolate.\nconst serviceaccounts = [];\nconst randomserviceaccount = serviceaccounts[Math.floor(Math.random() * serviceaccounts.length)]; // do not edit\n\n// Extra Workers that serve downloads/streams to spread the load, e.g. ['https://dl1.example.workers.dev']\nconst domains_for_dl = [''];\nconst domain_for_dl = domains_for_dl[Math.floor(Math.random() * domains_for_dl.length)]; // do not edit\n\nconst blocked_region = []; // ISO country codes to block, e.g. ['IN', 'US']\nconst blocked_asn = []; // ASN numbers to block, e.g. [16509]\n\nconst drive_id = env('DRIVE_ID', 'root'); // 'root' for all of My Drive, or the ID of a folder or shared drive\n\nconst authConfig = {\n  \"siteName\": env('SITE_NAME', 'Google Drive Index'), // Website name\n  \"client_id\": env('CLIENT_ID', ''), // OAuth client ID from Google Cloud Console\n  \"client_secret\": env('CLIENT_SECRET', ''), // OAuth client secret\n  \"refresh_token\": env('REFRESH_TOKEN', ''), // OAuth refresh token\n  \"service_account\": false, // true to use the service account(s) above instead of OAuth\n  \"service_account_json\": randomserviceaccount, // do not edit\n  \"files_list_page_size\": 100,\n  \"search_result_list_page_size\": 100,\n  \"enable_cors_file_down\": false, // add Access-Control-Allow-Origin: * to downloads\n  \"enable_password_file_verify\": false, // folders with a \".password\" file (and everything inside them) ask for that password\n  \"direct_link_protection\": false, // only allow pages and downloads opened from this site (stops hotlinking)\n  \"disable_anonymous_download\": false, // require a login session for download links too\n  \"file_link_expiry\": 7, // days before a generated download link stops working\n  \"search_all_drives\": true, // search every drive listed in \"roots\", not only the current one\n  \"enable_login\": envBool('ENABLE_LOGIN', false), // require users to sign in\n  \"enable_signup\": false, // reserved\n  \"enable_social_login\": false, // allow \"Sign in with Google\" for listed users\n  \"google_client_id_for_login\": \"\", // OAuth client used for \"Sign in with Google\"\n  \"google_client_secret_for_login\": \"\",\n  \"redirect_domain\": \"\", // this site's origin for the Google sign-in redirect, e.g. https://index.example.com\n  \"login_database\": \"Local\", // \"Local\" (users_list below) | \"KV\" (usernames can't end in _session or _ip) | \"D1\"\n  \"login_days\": 7, // days a sign-in lasts\n  \"enable_ip_lock\": false, // download links only work from the IP that requested them\n  \"single_session\": false, // one active session per user (needs the ENV KV binding)\n  \"ip_changed_action\": false, // sign the user out when their IP changes (needs the ENV KV binding)\n  \"cors_domain\": \"*\", // Access-Control-Allow-Origin for API responses\n  \"users_list\": [\n    {\n      \"username\": \"admin\",\n      \"password\": env('ADMIN_PASSWORD', 'change-me')\n    }\n  ],\n  \"roots\": [\n    {\n      \"id\": drive_id,\n      \"type\": env('DRIVE_TYPE', drive_id === 'root' ? 'root' : /^0A[\\w-]{17}$/.test(drive_id) ? 'shared_drive' : 'folder'), // \"root\" (My Drive) | \"folder\" | \"shared_drive\"\n      \"name\": env('DRIVE_NAME', 'My Drive'),\n      \"protect_file_link\": false // only allow this drive's downloads when opened from this site\n    }\n  ]\n};\n\n// Encryption keys (64 hex characters each). Generate with `npm run keys`.\n// If left empty they are derived from your Drive credentials, which is safe but means\n// links change whenever the credentials change. Without any credentials to derive from, the\n// worker refuses to start rather than use a guessable key.\nconst crypto_base_key = env('CRYPTO_BASE_KEY', '');\nconst hmac_base_key = env('HMAC_BASE_KEY', '');\n\nconst uiConfig = {\n  \"theme\": \"auto\", // \"auto\" | \"dark\" | \"light\"\n  \"accent_color\": \"#2e90d1\", // any CSS colour\n  \"version\": \"3.1.0\", // do not edit\n  \"debug_mode\": false, // show a request log panel at the bottom of the page\n  \"logo_image\": false, // true: logo_link_name is an image URL; false: it is text\n  \"logo_height\": \"28px\",\n  \"logo_width\": \"\",\n  \"logo_link_name\": \"\", // logo image URL or text; empty uses siteName\n  \"favicon\": \"\", // favicon URL; empty uses the built-in icon\n  \"default_view\": \"list\", // \"list\" | \"grid\"\n  \"fixed_header\": true, // keep the top bar visible while scrolling\n  \"fixed_footer\": false,\n  \"hide_footer\": false,\n  \"contact_link\": \"\", // adds a Contact button when set\n  \"copyright_year\": new Date().getFullYear(),\n  \"company_name\": \"Google Drive Index\",\n  \"company_link\": \"\",\n  \"credit\": true, // show \"Powered by GDI\" in the footer\n  \"display_size\": true, // show file sizes\n  \"display_time\": true, // show modified dates\n  \"display_download\": true, // show download buttons in lists\n  \"disable_player\": false, // no in-page audio/video players\n  \"disable_video_download\": false, // hide download buttons on video pages\n  \"disable_audio_download\": false, // hide download buttons on audio pages\n  \"allow_selecting_files\": true, // checkboxes to copy many links at once\n  \"second_domain_for_dl\": false, // send downloads through domains_for_dl instead of this domain\n  \"poster\": \"\", // default video poster URL\n  \"audioposter\": \"\", // default audio cover URL\n  \"render_head_md\": true, // show HEAD.md above folder listings\n  \"render_readme_md\": true, // show README.md below folder listings\n  \"downloaddomain\": domain_for_dl, // do not edit\n  \"show_logout_button\": true, // only shown when login is enabled\n  \"show_quota\": false, // show the Drive storage bar\n};\n\nconst player_config = {\n  \"player\": \"movi\", // \"movi\" (switches audio and subtitle tracks inside the video) | \"artplayer\" | \"plyr\" | \"videojs\" | \"dplayer\" | \"jwplayer\" | \"native\"\n  \"subtitles\": true, // load .srt/.vtt/.ass files named like the video (Movie.en.srt, Movie.French.srt) from the same folder\n  \"remember_position\": true, // resume videos where the visitor stopped (stored in their browser)\n  \"artplayer_version\": \"5.4.0\",\n  \"movi_version\": \"0.4.1\",\n  \"videojs_version\": \"8.12.0\",\n  \"plyr_io_version\": \"3.7.8\",\n  \"jwplayer_version\": \"8.16.2\"\n};\n\n// ============================================================================\n// INTERNALS — no need to edit below this line\n// ============================================================================\n\nconst GDI_VERSION = '3.1.0';\nconst GDI_BUILD = '34023b6'; // short fingerprint of this code, set by the build script\nconst GDI_ASSETS = {\"hash\":\"e2c0b81fb7\",\"js\":\"(()=>{\\\"use strict\\\";const S=window.__GDI||{},m=S.ui||{},H=S.player||{},I=S.drives||[],d=(e,t=document)=>t.querySelector(e),B=(e,t=document)=>Array.from(t.querySelectorAll(e)),c=e=>String(e??\\\"\\\").replace(/[&<>\\\"']/g,t=>({\\\"&\\\":\\\"&amp;\\\",\\\"<\\\":\\\"&lt;\\\",\\\">\\\":\\\"&gt;\\\",'\\\"':\\\"&quot;\\\",\\\"'\\\":\\\"&#39;\\\"})[t]),nt=e=>new Promise(t=>setTimeout(t,e)),ue=e=>{try{return decodeURIComponent(e)}catch{return e}},se=(e,t)=>`${e.toLocaleString()} ${t}${e===1?\\\"\\\":\\\"s\\\"}`;function z(e){const t=Number(e);if(!isFinite(t)||t<0||e===void 0||e===null||e===\\\"\\\")return\\\"\\\";const n=[\\\"B\\\",\\\"KB\\\",\\\"MB\\\",\\\"GB\\\",\\\"TB\\\",\\\"PB\\\"];let a=0,i=t;for(;i>=1024&&a<n.length-1;)i/=1024,a++;return(a===0?i:i.toFixed(i<10?2:1))+\\\" \\\"+n[a]}const at=new Intl.DateTimeFormat(void 0,{year:\\\"numeric\\\",month:\\\"short\\\",day:\\\"numeric\\\"}),it=new Intl.DateTimeFormat(void 0,{dateStyle:\\\"medium\\\",timeStyle:\\\"short\\\"}),ke=(e,t)=>{if(!e)return\\\"\\\";const n=new Date(e);return isNaN(n)?\\\"\\\":(t?it:at).format(n)},R=e=>(m.second_domain_for_dl&&m.downloaddomain?m.downloaddomain:location.origin)+e,Le=e=>location.origin+e,Me=e=>Le(e)+\\\"&preview=1\\\";function C(e){return C.cache=C.cache||{},C.cache[e]||(C.cache[e]=new Promise((t,n)=>{const a=document.createElement(\\\"script\\\");a.src=e,a.async=!0,a.onload=t,a.onerror=()=>n(new Error(\\\"Failed to load \\\"+e)),document.head.appendChild(a)}))}function xe(e){if(d(`link[href=\\\"${e}\\\"]`))return;const t=document.createElement(\\\"link\\\");t.rel=\\\"stylesheet\\\",t.href=e,document.head.appendChild(t)}async function he(e,t=\\\"Link copied\\\"){try{await navigator.clipboard.writeText(e)}catch{const a=document.createElement(\\\"textarea\\\");a.value=e,a.style.position=\\\"fixed\\\",a.style.opacity=\\\"0\\\",document.body.appendChild(a),a.select(),document.execCommand(\\\"copy\\\"),a.remove()}Se(t)}const oe='<path d=\\\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\\\"/><path d=\\\"M14 2v4a2 2 0 0 0 2 2h4\\\"/>',Ke={folder:'<path d=\\\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\\\"/>',file:oe,text:oe+'<path d=\\\"M16 13H8M16 17H8M10 9H8\\\"/>',sheet:oe+'<path d=\\\"M8 13h8M8 17h8M12 11v8\\\"/>',slides:oe+'<rect x=\\\"8\\\" y=\\\"12\\\" width=\\\"8\\\" height=\\\"6\\\" rx=\\\"1\\\"/>',pdf:oe+'<path d=\\\"M9 15h1.5a1.5 1.5 0 0 0 0-3H9v6M15 12v6M15 12h2\\\"/>',image:'<rect width=\\\"18\\\" height=\\\"18\\\" x=\\\"3\\\" y=\\\"3\\\" rx=\\\"2\\\"/><circle cx=\\\"9\\\" cy=\\\"9\\\" r=\\\"2\\\"/><path d=\\\"m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21\\\"/>',video:'<path d=\\\"m22 8-6 4 6 4V8Z\\\"/><rect width=\\\"14\\\" height=\\\"12\\\" x=\\\"2\\\" y=\\\"6\\\" rx=\\\"2\\\"/>',audio:'<path d=\\\"M9 18V5l12-2v13\\\"/><circle cx=\\\"6\\\" cy=\\\"18\\\" r=\\\"3\\\"/><circle cx=\\\"18\\\" cy=\\\"16\\\" r=\\\"3\\\"/>',archive:'<rect width=\\\"20\\\" height=\\\"5\\\" x=\\\"2\\\" y=\\\"3\\\" rx=\\\"1\\\"/><path d=\\\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4\\\"/>',code:'<path d=\\\"m16 18 6-6-6-6M8 6l-6 6 6 6\\\"/>',drive:'<path d=\\\"M22 12H2\\\"/><path d=\\\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\\\"/><path d=\\\"M6 16h.01M10 16h.01\\\"/>',search:'<circle cx=\\\"11\\\" cy=\\\"11\\\" r=\\\"8\\\"/><path d=\\\"m21 21-4.3-4.3\\\"/>',download:'<path d=\\\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\\\"/><path d=\\\"m7 10 5 5 5-5M12 15V3\\\"/>',link:'<path d=\\\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\\\"/><path d=\\\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\\\"/>',right:'<path d=\\\"m9 18 6-6-6-6\\\"/>',left:'<path d=\\\"m15 18-6-6 6-6\\\"/>',down:'<path d=\\\"m6 9 6 6 6-6\\\"/>',sun:'<circle cx=\\\"12\\\" cy=\\\"12\\\" r=\\\"4\\\"/><path d=\\\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\\\"/>',moon:'<path d=\\\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\\\"/>',auto:'<rect width=\\\"20\\\" height=\\\"14\\\" x=\\\"2\\\" y=\\\"3\\\" rx=\\\"2\\\"/><path d=\\\"M8 21h8M12 17v4\\\"/>',grid:'<rect width=\\\"7\\\" height=\\\"7\\\" x=\\\"3\\\" y=\\\"3\\\" rx=\\\"1.5\\\"/><rect width=\\\"7\\\" height=\\\"7\\\" x=\\\"14\\\" y=\\\"3\\\" rx=\\\"1.5\\\"/><rect width=\\\"7\\\" height=\\\"7\\\" x=\\\"14\\\" y=\\\"14\\\" rx=\\\"1.5\\\"/><rect width=\\\"7\\\" height=\\\"7\\\" x=\\\"3\\\" y=\\\"14\\\" rx=\\\"1.5\\\"/>',list:'<path d=\\\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\\\"/>',logout:'<path d=\\\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\\\"/><path d=\\\"m16 17 5-5-5-5M21 12H9\\\"/>',x:'<path d=\\\"M18 6 6 18M6 6l12 12\\\"/>',check:'<path d=\\\"M20 6 9 17l-5-5\\\"/>',copy:'<rect width=\\\"14\\\" height=\\\"14\\\" x=\\\"8\\\" y=\\\"8\\\" rx=\\\"2\\\"/><path d=\\\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\\\"/>',external:'<path d=\\\"M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\\\"/>',home:'<path d=\\\"m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\\\"/><path d=\\\"M9 22V12h6v10\\\"/>',alert:'<circle cx=\\\"12\\\" cy=\\\"12\\\" r=\\\"10\\\"/><path d=\\\"M12 8v4M12 16h.01\\\"/>',lock:'<rect width=\\\"18\\\" height=\\\"11\\\" x=\\\"3\\\" y=\\\"11\\\" rx=\\\"2\\\"/><path d=\\\"M7 11V7a5 5 0 0 1 10 0v4\\\"/>',sort:'<path d=\\\"m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16\\\"/>',mail:'<rect width=\\\"20\\\" height=\\\"16\\\" x=\\\"2\\\" y=\\\"4\\\" rx=\\\"2\\\"/><path d=\\\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\\\"/>',more:'<circle cx=\\\"12\\\" cy=\\\"12\\\" r=\\\"1\\\"/><circle cx=\\\"19\\\" cy=\\\"12\\\" r=\\\"1\\\"/><circle cx=\\\"5\\\" cy=\\\"12\\\" r=\\\"1\\\"/>',play:'<path d=\\\"M6 3l14 9-14 9V3z\\\"/>',back:'<path d=\\\"M19 12H5M12 19l-7-7 7-7\\\"/>',restart:'<path d=\\\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\\\"/><path d=\\\"M3 3v5h5\\\"/>',pause:'<path d=\\\"M6 4h4v16H6zM14 4h4v16h-4z\\\"/>',bug:'<path d=\\\"M8 2l1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3 3 0 1 1 6 0v1\\\"/><path d=\\\"M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4\\\"/>'},u=(e,t=\\\"\\\")=>`<svg class=\\\"i ${t}\\\" viewBox=\\\"0 0 24 24\\\" fill=\\\"none\\\" stroke=\\\"currentColor\\\" stroke-width=\\\"2\\\" stroke-linecap=\\\"round\\\" stroke-linejoin=\\\"round\\\" aria-hidden=\\\"true\\\">${Ke[e]||Ke.file}</svg>`,N=\\\"application/vnd.google-apps.folder\\\",Ge={video:[\\\"mp4\\\",\\\"webm\\\",\\\"mkv\\\",\\\"mov\\\",\\\"m4v\\\",\\\"avi\\\",\\\"wmv\\\",\\\"flv\\\",\\\"mpg\\\",\\\"mpeg\\\",\\\"ts\\\",\\\"3gp\\\",\\\"asf\\\",\\\"rm\\\",\\\"rmvb\\\",\\\"m3u8\\\"],audio:[\\\"mp3\\\",\\\"flac\\\",\\\"wav\\\",\\\"ogg\\\",\\\"oga\\\",\\\"opus\\\",\\\"m4a\\\",\\\"aac\\\",\\\"wma\\\",\\\"alac\\\"],image:[\\\"jpg\\\",\\\"jpeg\\\",\\\"png\\\",\\\"gif\\\",\\\"webp\\\",\\\"avif\\\",\\\"bmp\\\",\\\"svg\\\",\\\"ico\\\",\\\"tif\\\",\\\"tiff\\\",\\\"heic\\\"],archive:[\\\"zip\\\",\\\"rar\\\",\\\"7z\\\",\\\"tar\\\",\\\"gz\\\",\\\"bz2\\\",\\\"xz\\\",\\\"iso\\\"],code:[\\\"txt\\\",\\\"md\\\",\\\"markdown\\\",\\\"json\\\",\\\"js\\\",\\\"mjs\\\",\\\"ts\\\",\\\"tsx\\\",\\\"jsx\\\",\\\"css\\\",\\\"scss\\\",\\\"html\\\",\\\"htm\\\",\\\"xml\\\",\\\"yml\\\",\\\"yaml\\\",\\\"toml\\\",\\\"ini\\\",\\\"cfg\\\",\\\"conf\\\",\\\"log\\\",\\\"csv\\\",\\\"tsv\\\",\\\"srt\\\",\\\"vtt\\\",\\\"ass\\\",\\\"nfo\\\",\\\"sh\\\",\\\"bat\\\",\\\"ps1\\\",\\\"py\\\",\\\"rb\\\",\\\"php\\\",\\\"go\\\",\\\"rs\\\",\\\"java\\\",\\\"kt\\\",\\\"c\\\",\\\"h\\\",\\\"cpp\\\",\\\"hpp\\\",\\\"cs\\\",\\\"swift\\\",\\\"sql\\\",\\\"lua\\\",\\\"r\\\",\\\"dart\\\",\\\"env\\\",\\\"gitignore\\\"],sheet:[\\\"xls\\\",\\\"xlsx\\\",\\\"ods\\\"],slides:[\\\"ppt\\\",\\\"pptx\\\",\\\"odp\\\"],text:[\\\"doc\\\",\\\"docx\\\",\\\"odt\\\",\\\"rtf\\\",\\\"epub\\\"]},fe={\\\"application/vnd.google-apps.document\\\":{name:\\\"Google Doc\\\",icon:\\\"text\\\",formats:[\\\"pdf\\\",\\\"docx\\\",\\\"txt\\\"]},\\\"application/vnd.google-apps.spreadsheet\\\":{name:\\\"Google Sheet\\\",icon:\\\"sheet\\\",formats:[\\\"pdf\\\",\\\"xlsx\\\",\\\"csv\\\"]},\\\"application/vnd.google-apps.presentation\\\":{name:\\\"Google Slides\\\",icon:\\\"slides\\\",formats:[\\\"pdf\\\",\\\"pptx\\\"]},\\\"application/vnd.google-apps.drawing\\\":{name:\\\"Google Drawing\\\",icon:\\\"image\\\",formats:[\\\"png\\\",\\\"pdf\\\"]}};function A(e){return(e.fileExtension||(e.name.includes(\\\".\\\")?e.name.split(\\\".\\\").pop():\\\"\\\")).toLowerCase()}function re(e){if(e.mimeType===N)return\\\"folder\\\";if(fe[e.mimeType])return\\\"gdoc\\\";const t=A(e),n=e.mimeType||\\\"\\\";if(t===\\\"pdf\\\"||n===\\\"application/pdf\\\")return\\\"pdf\\\";for(const a of[\\\"video\\\",\\\"audio\\\",\\\"image\\\"])if(Ge[a].includes(t)||n.startsWith(a+\\\"/\\\"))return a;for(const a of[\\\"archive\\\",\\\"code\\\",\\\"sheet\\\",\\\"slides\\\",\\\"text\\\"])if(Ge[a].includes(t))return a;return n.startsWith(\\\"text/\\\")?\\\"code\\\":\\\"file\\\"}function Te(e){const t=re(e);return t===\\\"gdoc\\\"?u(fe[e.mimeType].icon,\\\"t-gdoc\\\"):u(t===\\\"file\\\"?\\\"file\\\":t,\\\"t-\\\"+t)}async function X(e,t={},n=3){let a;for(let i=0;i<n;i++)try{const l=await fetch(e,{method:\\\"POST\\\",headers:{\\\"Content-Type\\\":\\\"application/json\\\"},body:JSON.stringify(t)}),s=await l.json().catch(()=>null);if(l.status===401&&S.login)return location.href=\\\"/login?error=\\\"+encodeURIComponent(s?.error?.message||\\\"Please sign in\\\"),new Promise(()=>{});if(!l.ok)throw new Error(s?.error?.message||s?.message||`Request failed (${l.status})`);if(!s)throw new Error(\\\"Empty response\\\");return s}catch(l){if(a=l,/not found|invalid/i.test(l.message))break;i<n-1&&await nt(700*(i+1))}throw a}const le=e=>\\\"gdi-pw:\\\"+e;function Ee(e){for(let t=e.replace(/[^/]*$/,\\\"\\\");t;t=t.replace(/[^/]*\\\\/$/,\\\"\\\")){const n=sessionStorage.getItem(le(t));if(n!==null)return n}return\\\"\\\"}const _e=new Map;function Se(e,t=\\\"ok\\\"){let n=d(\\\"#toasts\\\");n||(n=document.createElement(\\\"div\\\"),n.id=\\\"toasts\\\",document.body.appendChild(n));const a=document.createElement(\\\"div\\\");a.className=\\\"toast \\\"+t,a.innerHTML=u(t===\\\"error\\\"?\\\"alert\\\":\\\"check\\\")+`<span>${c(e)}</span>`,n.appendChild(a),setTimeout(()=>{a.classList.add(\\\"out\\\"),setTimeout(()=>a.remove(),250)},2600)}const E={get theme(){return localStorage.getItem(\\\"gdi-theme\\\")||\\\"auto\\\"},set theme(e){localStorage.setItem(\\\"gdi-theme\\\",e)},get view(){return localStorage.getItem(\\\"gdi-view\\\")||(m.default_view===\\\"grid\\\"?\\\"grid\\\":\\\"list\\\")},set view(e){localStorage.setItem(\\\"gdi-view\\\",e)},get sort(){try{return JSON.parse(localStorage.getItem(\\\"gdi-sort\\\"))||{by:\\\"name\\\",dir:1}}catch{return{by:\\\"name\\\",dir:1}}},set sort(e){localStorage.setItem(\\\"gdi-sort\\\",JSON.stringify(e))}};function He(){let e=E.theme;if([\\\"auto\\\",\\\"light\\\",\\\"dark\\\"].includes(e)||(e=\\\"auto\\\"),e===\\\"auto\\\"){const n=String(m.theme||\\\"auto\\\").toLowerCase();n===\\\"auto\\\"?e=matchMedia(\\\"(prefers-color-scheme: dark)\\\").matches?\\\"dark\\\":\\\"light\\\":e=[\\\"dark\\\",\\\"darkly\\\",\\\"cyborg\\\",\\\"slate\\\",\\\"solar\\\",\\\"superhero\\\",\\\"vapor\\\",\\\"quartz\\\"].includes(n)?\\\"dark\\\":\\\"light\\\"}document.documentElement.dataset.theme=e;const t=d(\\\"#theme-btn\\\");t&&(t.innerHTML=u(E.theme===\\\"auto\\\"?\\\"auto\\\":E.theme===\\\"dark\\\"?\\\"moon\\\":\\\"sun\\\"),t.title=\\\"Theme: \\\"+E.theme)}matchMedia(\\\"(prefers-color-scheme: dark)\\\").addEventListener?.(\\\"change\\\",He);function Ce(){const e=location.pathname,t=new URLSearchParams(location.search);if(e===\\\"/fallback\\\")return{page:t.has(\\\"a\\\")?\\\"file\\\":\\\"list\\\",fallback:!0,id:t.get(\\\"id\\\")||\\\"\\\",drive:0,play:t.has(\\\"play\\\")};let n=e.match(/^\\\\/(\\\\d+):search$/);return n?{page:\\\"search\\\",drive:+n[1],q:t.get(\\\"q\\\")||\\\"\\\"}:(n=e.match(/^\\\\/(\\\\d+):(\\\\/.*)$/),n?{page:n[2].endsWith(\\\"/\\\")?\\\"list\\\":\\\"file\\\",drive:+n[1],path:n[2],play:t.has(\\\"play\\\")}:{page:\\\"home\\\",drive:0})}let k=0,L=Ce();function j(e,t=!1){e===location.pathname+location.search&&!t||(history[t?\\\"replaceState\\\":\\\"pushState\\\"]({y:0,film:!t&&/[?&]play=/.test(e)},\\\"\\\",e),pe(),window.scrollTo(0,0))}document.addEventListener(\\\"click\\\",e=>{const t=e.target.closest(\\\"a[href]\\\");if(!t||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||t.target||t.hasAttribute(\\\"download\\\")||t.dataset.native!==void 0)return;const n=new URL(t.href,location.href);n.origin===location.origin&&/^\\\\/(\\\\d+:|fallback$|$)/.test(n.pathname)&&(e.preventDefault(),j(n.pathname+n.search))});let ve=\\\"\\\";window.addEventListener(\\\"popstate\\\",()=>{ve&&(history.replaceState(history.state,\\\"\\\",ve),document.title=\\\"\\\"),ve=\\\"\\\",pe()});function st(){return m.logo_image&&m.logo_link_name?`<img src=\\\"${c(m.logo_link_name)}\\\" alt=\\\"${c(S.siteName)}\\\" style=\\\"${m.logo_height?`height:${c(m.logo_height)};`:\\\"height:28px;\\\"}${m.logo_width?`width:${c(m.logo_width)};`:\\\"\\\"}\\\">`:`<span class=\\\"brand-mark\\\"></span><span class=\\\"brand-name\\\">${c(m.logo_link_name||S.siteName)}</span>`}function ot(){document.body.classList.toggle(\\\"fixed-header\\\",m.fixed_header!==!1),document.body.classList.toggle(\\\"fixed-footer\\\",!!m.fixed_footer),Tt.innerHTML=`\\n<header class=\\\"topbar\\\">\\n  <div class=\\\"topbar-inner\\\">\\n    <a class=\\\"brand\\\" href=\\\"/\\\">${st()}</a>\\n    ${I.length>1?`<div class=\\\"menu\\\" id=\\\"drive-menu\\\">\\n      <button class=\\\"btn btn-ghost drive-btn\\\" data-menu>${u(\\\"drive\\\")}<span class=\\\"drive-name\\\"></span>${u(\\\"down\\\",\\\"sm\\\")}</button>\\n      <div class=\\\"menu-pop\\\">${I.map((e,t)=>`<a class=\\\"menu-item\\\" data-drive=\\\"${t}\\\" href=\\\"/${t}:/\\\">${u(\\\"drive\\\")}<span>${c(e)}</span></a>`).join(\\\"\\\")}</div>\\n    </div>`:\\\"\\\"}\\n    <form class=\\\"search\\\" id=\\\"search-form\\\" role=\\\"search\\\">\\n      ${u(\\\"search\\\")}\\n      <input id=\\\"search-input\\\" type=\\\"search\\\" name=\\\"q\\\" placeholder=\\\"Search files\\\" autocomplete=\\\"off\\\" aria-label=\\\"Search\\\">\\n      <kbd>/</kbd>\\n    </form>\\n    <div class=\\\"top-actions\\\">\\n      ${m.contact_link?`<a class=\\\"btn btn-ghost btn-icon\\\" href=\\\"${c(m.contact_link)}\\\" target=\\\"_blank\\\" rel=\\\"noopener\\\" title=\\\"Contact\\\">${u(\\\"mail\\\")}</a>`:\\\"\\\"}\\n      <button class=\\\"btn btn-ghost btn-icon\\\" id=\\\"theme-btn\\\" type=\\\"button\\\"></button>\\n      ${S.login&&m.show_logout_button!==!1?`<a class=\\\"btn btn-ghost btn-icon\\\" href=\\\"/logout\\\" data-native title=\\\"Sign out\\\">${u(\\\"logout\\\")}</a>`:\\\"\\\"}\\n    </div>\\n  </div>\\n  <div class=\\\"progress\\\" id=\\\"progress\\\"></div>\\n</header>\\n<main id=\\\"content\\\" class=\\\"container\\\"></main>\\n${m.show_quota?'<div class=\\\"container\\\"><div class=\\\"quota\\\" id=\\\"quota\\\" hidden><div class=\\\"quota-text\\\"></div><div class=\\\"quota-bar\\\"><span></span></div></div></div>':\\\"\\\"}\\n<footer class=\\\"footer\\\"${m.hide_footer?\\\" hidden\\\":\\\"\\\"}>\\n  <div class=\\\"container footer-inner\\\">\\n    <span>\\\\xA9 ${c(m.copyright_year||new Date().getFullYear())} ${m.company_link?`<a href=\\\"${c(m.company_link)}\\\" target=\\\"_blank\\\" rel=\\\"noopener\\\">${c(m.company_name||S.siteName)}</a>`:c(m.company_name||S.siteName)}</span>\\n    ${m.credit?`<span class=\\\"muted\\\">Powered by <a href=\\\"https://gitlab.com/GoogleDriveIndex/Google-Drive-Index\\\" target=\\\"_blank\\\" rel=\\\"noopener\\\">Google Drive Index</a> v${c(S.version)} (${c(S.build)})</span>`:\\\"\\\"}\\n  </div>\\n</footer>\\n<div class=\\\"selbar\\\" id=\\\"selbar\\\" hidden>\\n  <span id=\\\"sel-count\\\"></span>\\n  <button class=\\\"btn btn-sm\\\" id=\\\"sel-copy\\\">${u(\\\"copy\\\")}Copy links</button>\\n  <button class=\\\"btn btn-sm btn-ghost btn-icon\\\" id=\\\"sel-clear\\\" title=\\\"Clear selection\\\">${u(\\\"x\\\")}</button>\\n</div>`,d(\\\"#theme-btn\\\").addEventListener(\\\"click\\\",()=>{E.theme={auto:\\\"light\\\",light:\\\"dark\\\",dark:\\\"auto\\\"}[E.theme]||\\\"auto\\\",He(),Se(\\\"Theme: \\\"+E.theme)}),He(),d(\\\"#search-form\\\").addEventListener(\\\"submit\\\",e=>{e.preventDefault();const t=d(\\\"#search-input\\\").value.trim();t&&j(`/${L.drive||0}:search?q=${encodeURIComponent(t)}`)}),document.addEventListener(\\\"click\\\",e=>{const t=e.target.closest(\\\"[data-menu]\\\");B(\\\".menu.open\\\").forEach(n=>{(!t||n!==t.parentElement)&&n.classList.remove(\\\"open\\\")}),t&&(e.preventDefault(),t.parentElement.classList.toggle(\\\"open\\\"))}),document.addEventListener(\\\"keydown\\\",e=>{const t=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);e.key===\\\"/\\\"&&!t&&(e.preventDefault(),d(\\\"#search-input\\\").focus()),e.key===\\\"Escape\\\"&&(B(\\\".menu.open\\\").forEach(n=>n.classList.remove(\\\"open\\\")),t&&document.activeElement.blur(),je())}),d(\\\"#sel-copy\\\").addEventListener(\\\"click\\\",()=>{const e=Array.from(U.values());e.length&&he(e.join(`\\n`),se(e.length,\\\"link\\\")+\\\" copied\\\")}),d(\\\"#sel-clear\\\").addEventListener(\\\"click\\\",je),m.show_quota&&lt(),m.debug_mode&&de.mount()}function rt(){const e=d(\\\".drive-name\\\");e&&(e.textContent=I[L.drive]||I[0]||\\\"\\\"),B(\\\"#drive-menu .menu-item\\\").forEach(n=>n.classList.toggle(\\\"active\\\",+n.dataset.drive===L.drive&&L.page!==\\\"home\\\"));const t=d(\\\"#search-input\\\");t&&(t.value=L.page===\\\"search\\\"?L.q:\\\"\\\"),d(\\\"#drive-menu\\\")?.toggleAttribute(\\\"hidden\\\",L.page===\\\"home\\\")}function K(e){const t=d(\\\"#progress\\\");t&&t.classList.toggle(\\\"on\\\",e)}async function lt(){try{const n=(await(await fetch(`/${L.drive||0}:quota`)).json()).storageQuota;if(!n)return;const a=+n.usage||0,i=+n.limit||0,l=i?Math.min(100,a/i*100):0,s=d(\\\"#quota\\\");d(\\\".quota-text\\\",s).textContent=i?`${z(a)} of ${z(i)} used (${l.toFixed(1)}%)`:`${z(a)} used`,d(\\\".quota-bar span\\\",s).style.width=l+\\\"%\\\",s.classList.toggle(\\\"warn\\\",l>90),s.hidden=!1}catch{}}const U=new Map;function ge(){const e=d(\\\"#selbar\\\");if(!e)return;e.hidden=U.size===0,d(\\\"#sel-count\\\").textContent=se(U.size,\\\"file\\\")+\\\" selected\\\";const t=d(\\\"#select-all\\\");if(t){const n=B(\\\".row-check\\\");t.checked=n.length>0&&n.every(a=>a.checked),t.indeterminate=!t.checked&&n.some(a=>a.checked)}}function je(){U.clear(),B(\\\".row-check\\\").forEach(e=>{e.checked=!1,e.closest(\\\".item\\\")?.classList.remove(\\\"selected\\\")}),ge()}function ye(e){return`<nav class=\\\"crumbs\\\" aria-label=\\\"Breadcrumb\\\">${e.map((t,n)=>{const a=n===e.length-1,i=`${t.icon?u(t.icon,\\\"sm\\\"):\\\"\\\"}<span>${c(t.label)}</span>`;return(n?u(\\\"right\\\",\\\"sep\\\"):\\\"\\\")+(a||!t.href?`<span class=\\\"crumb current\\\" title=\\\"${c(t.label)}\\\">${i}</span>`:`<a class=\\\"crumb\\\" href=\\\"${c(t.href)}\\\" title=\\\"${c(t.label)}\\\">${i}</a>`)}).join(\\\"\\\")}</nav>`}function De(e,t,n){const a=[{label:I[e]||\\\"Drive\\\",href:`/${e}:/`,icon:\\\"drive\\\"}],i=t.split(\\\"/\\\").filter(Boolean);let l=`/${e}:/`;return i.forEach((s,p)=>{const y=p===i.length-1;l+=s+(y&&n?\\\"\\\":\\\"/\\\"),a.push({label:ue(s),href:l})}),I.length>1&&a.unshift({label:\\\"Home\\\",href:\\\"/\\\",icon:\\\"home\\\"}),ye(a)}const G=(e,t,n=\\\"\\\",a=\\\"\\\")=>`<div class=\\\"empty\\\">${u(e)}<h3>${c(t)}</h3>${n?`<p>${c(n)}</p>`:\\\"\\\"}${a}</div>`,Z=e=>G(\\\"alert\\\",\\\"Something went wrong\\\",String(e?.message||e),'<button class=\\\"btn\\\" onclick=\\\"location.reload()\\\">Try again</button>'),Ie=e=>`<div class=\\\"skeleton\\\">${'<div class=\\\"sk-row\\\"><span></span><span></span><span></span></div>'.repeat(e)}</div>`;function F(e){document.title=e?`${e} \\\\xB7 ${S.siteName}`:S.siteName}const O=()=>d(\\\"#content\\\");function We(){if(I.length===1)return j(\\\"/0:/\\\",!0);F(\\\"\\\"),O().innerHTML=`\\n<section class=\\\"hero\\\">\\n  <h1>${c(S.siteName)}</h1>\\n  <p class=\\\"muted\\\">${se(I.length,\\\"drive\\\")} available</p>\\n</section>\\n<div class=\\\"drive-grid\\\">${I.map((e,t)=>`\\n  <a class=\\\"drive-card\\\" href=\\\"/${t}:/\\\">\\n    <span class=\\\"drive-card-icon\\\">${u(\\\"drive\\\")}</span>\\n    <span class=\\\"drive-card-name\\\">${c(e)}</span>\\n    ${u(\\\"right\\\",\\\"chev\\\")}\\n  </a>`).join(\\\"\\\")}\\n</div>`}function Pe(e){const t=E.view,n=E.sort;return`\\n${e}\\n<div id=\\\"head-md\\\" class=\\\"markdown card\\\" hidden></div>\\n<div class=\\\"toolbar\\\">\\n  <div class=\\\"filter\\\">${u(\\\"search\\\",\\\"sm\\\")}<input id=\\\"filter\\\" type=\\\"search\\\" placeholder=\\\"Filter this folder\\\" autocomplete=\\\"off\\\"></div>\\n  <div class=\\\"toolbar-right\\\">\\n    <span class=\\\"muted count\\\" id=\\\"count\\\"></span>\\n    <label class=\\\"select\\\" title=\\\"Sort\\\">${u(\\\"sort\\\",\\\"sm\\\")}\\n      <select id=\\\"sort\\\">\\n        ${[[\\\"name\\\",1,\\\"Name A\\\\u2013Z\\\"],[\\\"name\\\",-1,\\\"Name Z\\\\u2013A\\\"],[\\\"date\\\",-1,\\\"Newest\\\"],[\\\"date\\\",1,\\\"Oldest\\\"],[\\\"size\\\",-1,\\\"Largest\\\"],[\\\"size\\\",1,\\\"Smallest\\\"]].map(([a,i,l])=>`<option value=\\\"${a}:${i}\\\"${n.by===a&&n.dir===i?\\\" selected\\\":\\\"\\\"}>${l}</option>`).join(\\\"\\\")}\\n      </select>\\n    </label>\\n    <div class=\\\"segmented\\\" role=\\\"group\\\" aria-label=\\\"View\\\">\\n      <button class=\\\"btn btn-ghost btn-icon${t===\\\"list\\\"?\\\" active\\\":\\\"\\\"}\\\" data-view=\\\"list\\\" title=\\\"List view\\\">${u(\\\"list\\\")}</button>\\n      <button class=\\\"btn btn-ghost btn-icon${t===\\\"grid\\\"?\\\" active\\\":\\\"\\\"}\\\" data-view=\\\"grid\\\" title=\\\"Grid view\\\">${u(\\\"grid\\\")}</button>\\n    </div>\\n  </div>\\n</div>\\n<div class=\\\"card listing ${t}\\\" id=\\\"listing\\\">\\n  ${t===\\\"list\\\"?`<div class=\\\"list-head\\\">\\n    ${m.allow_selecting_files?'<input type=\\\"checkbox\\\" id=\\\"select-all\\\" class=\\\"check\\\" aria-label=\\\"Select all\\\">':\\\"<span></span>\\\"}\\n    <span>Name</span><span class=\\\"col-size\\\">${m.display_size?\\\"Size\\\":\\\"\\\"}</span><span class=\\\"col-date\\\">${m.display_time?\\\"Modified\\\":\\\"\\\"}</span><span></span>\\n  </div>`:\\\"\\\"}\\n  <div id=\\\"items\\\">${Ie(8)}</div>\\n  <div id=\\\"sentinel\\\"></div>\\n</div>\\n<div id=\\\"readme-md\\\" class=\\\"markdown card\\\" hidden></div>`}function ze(e){const t=k,n=e.cached||{items:[],next:null,index:0,done:!1};let a=!1,i=\\\"\\\";const l=d(\\\"#items\\\"),s=d(\\\"#listing\\\");function p(){const{by:o,dir:r}=E.sort,w=n.items.filter(x=>!i||x.name.toLowerCase().includes(i)),$=w.filter(x=>x.mimeType===N),v=w.filter(x=>x.mimeType!==N),M=(x,b)=>o===\\\"size\\\"?r*((+x.size||0)-(+b.size||0)):o===\\\"date\\\"?r*(new Date(x.modifiedTime||0)-new Date(b.modifiedTime||0)):r*x.name.localeCompare(b.name,void 0,{numeric:!0,sensitivity:\\\"base\\\"});return $.sort(o===\\\"size\\\"?(x,b)=>x.name.localeCompare(b.name,void 0,{numeric:!0}):M),v.sort(M),$.concat(v)}function y(o,r){const w=o.mimeType===N,$=e.hrefFor(o),v=o.link?R(o.link):\\\"\\\",M=fe[o.mimeType],x=m.allow_selecting_files&&!w&&v,b=x&&U.has(v),_=!w&&m.display_size?z(o.size):\\\"\\\",ne=m.display_time?ke(o.modifiedTime):\\\"\\\",ae=w?\\\"\\\":`\\n        <button class=\\\"btn btn-ghost btn-icon act\\\" data-act=\\\"copy\\\" title=\\\"Copy link\\\">${u(\\\"link\\\")}</button>\\n        ${m.display_download?M?`<a class=\\\"btn btn-ghost btn-icon act\\\" href=\\\"${c(v)}&fmt=${M.formats[0]}\\\" title=\\\"Export as ${M.formats[0].toUpperCase()}\\\" download>${u(\\\"download\\\")}</a>`:`<a class=\\\"btn btn-ghost btn-icon act\\\" href=\\\"${c(v)}\\\" title=\\\"Download\\\" download>${u(\\\"download\\\")}</a>`:\\\"\\\"}`,ie=$?`href=\\\"${c($)}\\\"`:'href=\\\"#\\\" data-open=\\\"1\\\"',me=x?`<input type=\\\"checkbox\\\" class=\\\"check row-check\\\" data-link=\\\"${c(v)}\\\"${b?\\\" checked\\\":\\\"\\\"} aria-label=\\\"Select ${c(o.name)}\\\">`:'<span class=\\\"check-gap\\\"></span>';if(E.view===\\\"grid\\\"){const q=re(o),V=o.hasThumbnail&&o.link&&(q===\\\"image\\\"||q===\\\"video\\\")?`<img loading=\\\"lazy\\\" decoding=\\\"async\\\" src=\\\"${c(Le(o.link))}&thumb=1\\\" alt=\\\"\\\" onerror=\\\"this.remove()\\\">`:\\\"\\\";return`<div class=\\\"item tile${w?\\\" folder\\\":\\\"\\\"}${b?\\\" selected\\\":\\\"\\\"}\\\" data-idx=\\\"${r}\\\">\\n  <a class=\\\"tile-media t-${q}\\\" ${ie}>${Te(o)}${V}${q===\\\"video\\\"&&V?`<span class=\\\"tile-play\\\">${u(\\\"play\\\")}</span>`:\\\"\\\"}</a>\\n  <div class=\\\"tile-body\\\">\\n    ${x?me:\\\"\\\"}\\n    <a class=\\\"tile-name\\\" ${ie} title=\\\"${c(o.name)}\\\">${c(o.name)}</a>\\n    <div class=\\\"tile-meta\\\">${c([_,ne].filter(Boolean).join(\\\" \\\\xB7 \\\"))}</div>\\n  </div>\\n  <div class=\\\"tile-acts\\\">${ae}</div>\\n</div>`}return`<div class=\\\"item row${b?\\\" selected\\\":\\\"\\\"}\\\" data-idx=\\\"${r}\\\">\\n  ${me}\\n  <a class=\\\"row-name\\\" ${ie} title=\\\"${c(o.name)}\\\">${Te(o)}<span>${c(o.name)}</span></a>\\n  <span class=\\\"col-size muted\\\">${c(_)}</span>\\n  <span class=\\\"col-date muted\\\">${c(ne)}</span>\\n  <span class=\\\"row-acts\\\">${ae}</span>\\n</div>`}let f=[];function g(){if(t!==k)return;f=p(),!n.items.length&&n.done?l.innerHTML=e.emptyHtml||G(\\\"folder\\\",\\\"This folder is empty\\\"):!f.length&&i?l.innerHTML=G(\\\"search\\\",\\\"No matches\\\",`Nothing here matches \\\\u201C${i}\\\\u201D.`):l.innerHTML=f.map(y).join(\\\"\\\")+(n.done?\\\"\\\":Ie(2));const o=n.items.filter(v=>v.mimeType===N).length,r=n.items.length-o,w=n.items.reduce((v,M)=>v+(+M.size||0),0),$=[];o&&$.push(se(o,\\\"folder\\\")),r&&$.push(se(r,\\\"file\\\")),m.display_size&&w&&$.push(z(w)),d(\\\"#count\\\").textContent=$.join(\\\" \\\\xB7 \\\")+(n.done?\\\"\\\":\\\" \\\\u2026\\\"),ge()}async function h(){if(!(a||n.done||t!==k)){a=!0,K(!0);try{const o=await e.fetchPage(n.next,n.index);if(t!==k)return;if(o?.error?.code===401){n.done=!0,e.onPassword?.(o.error.lock);return}const r=o?.data?.files||[];n.items.push(...r),n.next=o.nextPageToken||null,n.index=(o.curPageIndex||0)+1,n.done=!n.next,e.cacheKey&&_e.set(e.cacheKey,{...n,items:n.items.slice(),t:Date.now()}),g(),n.done&&e.onDone?.(n.items)}catch(o){if(t!==k)return;n.items.length?Se(o.message,\\\"error\\\"):l.innerHTML=Z(o),n.done=!0}finally{a=!1,K(!1)}!n.done&&t===k&&T(d(\\\"#sentinel\\\"))&&h()}}function T(o){return o?o.getBoundingClientRect().top<innerHeight+600:!1}const P=new IntersectionObserver(o=>{o.some(r=>r.isIntersecting)&&h()},{rootMargin:\\\"600px\\\"});P.observe(d(\\\"#sentinel\\\"));const D=()=>{t!==k&&P.disconnect()};window.addEventListener(\\\"popstate\\\",D,{once:!0}),d(\\\"#filter\\\").addEventListener(\\\"input\\\",o=>{i=o.target.value.trim().toLowerCase(),g()}),d(\\\"#sort\\\").addEventListener(\\\"change\\\",o=>{const[r,w]=o.target.value.split(\\\":\\\");E.sort={by:r,dir:+w},g()}),B(\\\"[data-view]\\\").forEach(o=>o.addEventListener(\\\"click\\\",()=>{if(E.view===o.dataset.view)return;E.view=o.dataset.view,B(\\\"[data-view]\\\").forEach(w=>w.classList.toggle(\\\"active\\\",w===o)),s.classList.toggle(\\\"grid\\\",E.view===\\\"grid\\\"),s.classList.toggle(\\\"list\\\",E.view===\\\"list\\\");const r=d(\\\".list-head\\\",s);if(r)r.hidden=E.view===\\\"grid\\\";else if(E.view===\\\"list\\\"){pe();return}g()})),s.addEventListener(\\\"change\\\",o=>{if(o.target.id===\\\"select-all\\\")B(\\\".row-check\\\",s).forEach(r=>{r.checked=o.target.checked,r.closest(\\\".item\\\").classList.toggle(\\\"selected\\\",r.checked),r.checked?U.set(r.dataset.link,r.dataset.link):U.delete(r.dataset.link)}),ge();else if(o.target.classList.contains(\\\"row-check\\\")){const r=o.target;r.closest(\\\".item\\\").classList.toggle(\\\"selected\\\",r.checked),r.checked?U.set(r.dataset.link,r.dataset.link):U.delete(r.dataset.link),ge()}}),s.addEventListener(\\\"click\\\",o=>{const r=o.target.closest(\\\".item\\\");if(!r)return;const w=f[+r.dataset.idx];if(!w)return;if(o.target.closest(\\\"[data-act]\\\")?.dataset.act===\\\"copy\\\"){o.preventDefault(),he(R(w.link));return}o.target.closest(\\\"[data-open]\\\")&&e.onOpen&&(o.preventDefault(),e.onOpen(w))}),n.items.length&&(g(),n.done&&e.onDone?.(n.items)),h()}async function Je(e,t){await Promise.all([C(\\\"https://cdn.jsdelivr.net/npm/marked@13.0.3/marked.min.js\\\"),C(\\\"https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js\\\")]),e.innerHTML=window.DOMPurify.sanitize(window.marked.parse(t)),e.hidden=!1}function Xe(e){const t=k,n=i=>e.find(l=>l.name.toLowerCase()===i&&l.link),a=[];if(m.render_head_md){const i=n(\\\"head.md\\\");i&&a.push([i,\\\"#head-md\\\"])}if(m.render_readme_md){const i=n(\\\"readme.md\\\");i&&a.push([i,\\\"#readme-md\\\"])}a.forEach(async([i,l])=>{try{const s=\\\"gdi-md:\\\"+i.name+i.modifiedTime+i.size;let p=sessionStorage.getItem(s);if(p===null){const y=await fetch(Me(i.link));if(!y.ok)return;p=await y.text();try{sessionStorage.setItem(s,p)}catch{}}t===k&&await Je(d(l),p)}catch{}})}function ct(){const e=L;if(e.fallback){F(\\\"Shared folder\\\"),O().innerHTML=Pe(ye([{label:\\\"Home\\\",href:\\\"/\\\",icon:\\\"home\\\"},{label:\\\"Shared folder\\\"}]));const a=le(e.id);ze({fetchPage:(i,l)=>X(\\\"/0:fallback\\\",{id:e.id,type:\\\"folder\\\",page_token:i,page_index:l,password:sessionStorage.getItem(a)||\\\"\\\"}),onPassword:()=>Ne(d(\\\"#items\\\"),a),hrefFor:i=>`/fallback?id=${encodeURIComponent(i.id)}${i.mimeType===N?\\\"\\\":\\\"&a=view\\\"}`,cacheKey:\\\"fb:\\\"+e.id,cached:Re(\\\"fb:\\\"+e.id),onDone:Xe});return}const t=e.path.split(\\\"/\\\").filter(Boolean);F(t.length?ue(t[t.length-1]):I[e.drive]),O().innerHTML=Pe(De(e.drive,e.path,!1));const n=location.pathname;ze({fetchPage:(a,i)=>X(n,{page_token:a,page_index:i,password:Ee(n)}),hrefFor:a=>n+encodeURIComponent(a.name)+(a.mimeType===N?\\\"/\\\":\\\"?a=view\\\"),cacheKey:\\\"p:\\\"+n,cached:Re(\\\"p:\\\"+n),onDone:Xe,onPassword:a=>Ne(d(\\\"#items\\\"),le(`/${e.drive}:${a||e.path}`))})}function Re(e){const t=_e.get(e);return!t||Date.now()-t.t>300*1e3?null:{items:t.items.slice(),next:t.next,index:t.index,done:t.done}}function Ne(e,t){const n=sessionStorage.getItem(t)!==null;sessionStorage.removeItem(t),e.innerHTML=`<form class=\\\"password-form\\\" id=\\\"pw-form\\\">${u(\\\"lock\\\")}<h3>${n?\\\"Wrong password, try again\\\":\\\"This folder is password protected\\\"}</h3>\\n      <input type=\\\"password\\\" class=\\\"input\\\" id=\\\"pw\\\" placeholder=\\\"Password\\\" autofocus required>\\n      <button class=\\\"btn btn-primary\\\">Unlock</button></form>`,d(\\\"#pw-form\\\").addEventListener(\\\"submit\\\",a=>{a.preventDefault(),sessionStorage.setItem(t,d(\\\"#pw\\\").value),pe()})}function dt(){const e=L;F(\\\"Search: \\\"+e.q),O().innerHTML=Pe(`<div class=\\\"page-head\\\"><h1>Results for \\\\u201C${c(e.q)}\\\\u201D</h1><p class=\\\"muted\\\">in ${c(I[e.drive]||\\\"Drive\\\")}</p></div>`),d(\\\"#filter\\\").placeholder=\\\"Filter results\\\",ze({fetchPage:(t,n)=>X(`/${e.drive}:search`,{q:e.q,page_token:t,page_index:n}),hrefFor:()=>null,onOpen:pt,emptyHtml:G(\\\"search\\\",\\\"No results\\\",`Nothing matched \\\\u201C${e.q}\\\\u201D. Try fewer or different words.`)})}async function pt(e){const t=e.mimeType===N,n=`/fallback?id=${encodeURIComponent(e.id)}${t?\\\"\\\":\\\"&a=view\\\"}`;K(!0);try{const a=await fetch(`/${e.rootIdx>=0?e.rootIdx:L.drive}:id2path`,{method:\\\"POST\\\",headers:{\\\"Content-Type\\\":\\\"application/json\\\"},body:JSON.stringify({id:e.id})}),i=await a.json().catch(()=>({}));if(a.ok&&i.path)return j(i.path+(t?\\\"\\\":\\\"?a=view\\\"))}catch{}finally{K(!1)}j(n)}const mt=/\\\\b(2160p|1440p|1080p|720p|480p|4K|UHD|HDR10\\\\+?|HDR|Dolby[ .]?Vision|DV|10bit|x26[45]|H\\\\.?26[45]|HEVC|AVC|AV1|Blu-?Ray|BDRip|BRRip|REMUX|WEB[-. ]?DL|WEB[-. ]?Rip|HDTV|HDRip|DVDRip|DDP?\\\\+?[. ]?[257]\\\\.[01]|DTS(?:-HD)?|TrueHD|Atmos|AAC(?:[. ]?[257]\\\\.[01])?|FLAC)(?![a-z0-9])/gi;function Y(e){let t=e.replace(/\\\\.[a-z0-9]{2,5}$/i,\\\"\\\");for(let g=0;g<2;g++)t=t.replace(/^\\\\s*(?:\\\\[[^\\\\]]*\\\\]|@\\\\S+|www\\\\.\\\\S+)\\\\s*[-–_]*\\\\s*/i,\\\"\\\")||t;const n=g=>(/\\\\s/.test(g.trim())?g.replace(/_/g,\\\" \\\"):g.replace(/[._]+/g,\\\" \\\")).replace(/\\\\s+/g,\\\" \\\").replace(/^[\\\\s.–-]+|[\\\\s.([{–-]+$/g,\\\"\\\"),a=[...t.matchAll(mt)],i=[...new Map(a.map(g=>[g[0].toLowerCase(),g[0].replace(/^(DDP?\\\\+?|AAC)[. ]/i,\\\"$1 \\\")])).values()].slice(0,5);let l=a.length?a[0].index:t.length;const s=t.match(/(?:^|[^a-z0-9])S(\\\\d{1,2})[. _]?E(\\\\d{1,3})(?!\\\\d)/i),p=[...t.slice(0,l).matchAll(/(?<![\\\\dp])(?:19|20)\\\\d{2}(?![\\\\dp])/g)].filter(g=>g.index>0),y=p.length?p[p.length-1]:null;let f=\\\"\\\";if(s){const g=s.index+s[0].length;f=l>g?n(t.slice(g,l)):\\\"\\\",l=Math.min(l,s.index)}return y&&(l=Math.min(l,y.index)),{title:n(t.slice(0,l))||n(t)||e,year:y?y[0]:\\\"\\\",episode:s?`Season ${+s[1]}, episode ${+s[2]}`:\\\"\\\",sub:f,tags:i}}const ut=e=>{const t=Math.floor(e/3600),n=Math.floor(e/60)%60,a=String(Math.floor(e%60)).padStart(2,\\\"0\\\");return t?`${t}:${String(n).padStart(2,\\\"0\\\")}:${a}`:`${n}:${a}`},ce=(e,t)=>e.hasThumbnail&&e.link?Le(e.link)+\\\"&thumb=\\\"+(t?2:1):\\\"\\\";let W=null;async function ht(){const e=L,t=k,n=location.pathname+(e.fallback?\\\"?id=\\\"+e.id:\\\"\\\");if(W?.key===n&&Date.now()-W.t<600*1e3)return F(W.file.name),Ze(W.file,t);const a=e.fallback?\\\"\\\":ue(e.path.split(\\\"/\\\").pop());F(a||\\\"File\\\"),O().innerHTML=`${e.fallback?ye([{label:\\\"Home\\\",href:\\\"/\\\",icon:\\\"home\\\"},{label:\\\"File\\\"}]):De(e.drive,e.path,!0)}\\n<section class=\\\"viewer card\\\"><div class=\\\"viewer-head\\\">${Ie(1)}</div><div class=\\\"viewer-body\\\"><div class=\\\"spinner\\\"></div></div></section>`,K(!0);let i;try{i=e.fallback?await X(\\\"/0:fallback\\\",{id:e.id,password:sessionStorage.getItem(le(e.id))||\\\"\\\"}):await X(location.pathname,{password:Ee(location.pathname)})}catch(l){t===k&&(d(\\\".viewer\\\").outerHTML=`<section class=\\\"card\\\">${Z(l)}</section>`);return}finally{K(!1)}if(t===k){if(i.error?.code===401)return Ne(d(\\\".viewer\\\"),le(e.fallback?e.id:`/${e.drive}:${i.error.lock}`));if(i.mimeType===N)return j(location.pathname+\\\"/\\\",!0);F(i.name),W={key:n,file:i,t:Date.now()},Ze(i,t)}}function Ze(e,t){const n=re(e)===\\\"video\\\";if(n&&L.play&&!m.disable_player)return gt(e,t);if(n)return vt(e,t);d(\\\".viewer\\\")||(O().innerHTML='<section class=\\\"viewer\\\"></section>'),yt(e,t)}const ft=[[\\\"VLC\\\",e=>`vlc://${e}`],[\\\"PotPlayer\\\",e=>`potplayer://${e}`],[\\\"IINA\\\",e=>`iina://weblink?url=${encodeURIComponent(e)}`],[\\\"nPlayer\\\",e=>`nplayer-${e}`],[\\\"MX Player\\\",(e,t)=>`intent:${e}#Intent;package=com.mxtech.videoplayer.ad;S.title=${encodeURIComponent(t)};end`],[\\\"MX Player Pro\\\",(e,t)=>`intent:${e}#Intent;package=com.mxtech.videoplayer.pro;S.title=${encodeURIComponent(t)};end`],[\\\"mpv (Android)\\\",e=>`intent://${e.replace(/^https?:\\\\/\\\\//,\\\"\\\")}#Intent;type=video/any;package=is.xyz.mpv;scheme=https;end;`],[\\\"mpv\\\",e=>`mpv://${btoa(e)}`],[\\\"1DM\\\",(e,t)=>`intent:${e}#Intent;component=idm.internet.download.manager/idm.internet.download.manager.Downloader;S.title=${encodeURIComponent(t)};end`]],Ye=(e,t,n)=>`<div class=\\\"menu\\\"><button class=\\\"btn\\\" data-menu>${u(\\\"external\\\")}Open in${u(\\\"down\\\",\\\"sm\\\")}</button>\\n          <div class=\\\"menu-pop${n?\\\" right\\\":\\\"\\\"}\\\">${ft.map(([a,i])=>`<a class=\\\"menu-item\\\" href=\\\"${c(i(t,e.name))}\\\" data-native>${c(a)}</a>`).join(\\\"\\\")}</div></div>`,we=()=>location.pathname+(L.fallback?`?id=${encodeURIComponent(L.id)}&a=view`:\\\"?a=view\\\");function vt(e,t){const n=R(e.link),a=Y(e.name),i=!m.disable_player,l=i&&H.remember_position!==!1?Be(J()):0,s=m.poster||ce(e,!0),p=c(we()+\\\"&play=1\\\"),y=`${u(\\\"video\\\")}${s?`<img src=\\\"${c(s)}\\\" alt=\\\"\\\" onerror=\\\"this.remove()\\\">`:\\\"\\\"}`,f=[a.year,a.episode,A(e).toUpperCase(),m.display_size?z(e.size):\\\"\\\",m.display_time?ke(e.modifiedTime):\\\"\\\"].filter(Boolean),g=(H.player||\\\"movi\\\")!==\\\"movi\\\"&&/^(mkv|avi|wmv|flv|rmvb?|asf)$/.test(A(e));O().innerHTML=`<div class=\\\"film\\\">\\n  ${s?`<div class=\\\"film-backdrop\\\"><img src=\\\"${c(s)}\\\" alt=\\\"\\\" onerror=\\\"this.parentElement.remove()\\\"></div>`:\\\"\\\"}\\n  ${L.fallback?ye([{label:\\\"Home\\\",href:\\\"/\\\",icon:\\\"home\\\"},{label:a.title}]):De(L.drive,L.path,!0)}\\n  <section class=\\\"film-main\\\">\\n    ${i?`<a class=\\\"film-poster\\\" href=\\\"${p}\\\" aria-label=\\\"Play\\\">${y}<span class=\\\"film-play\\\">${u(\\\"play\\\")}</span></a>`:`<div class=\\\"film-poster\\\">${y}</div>`}\\n    <div>\\n      <h1>${c(a.title)}</h1>\\n      ${a.sub?`<p class=\\\"film-sub\\\">${c(a.sub)}</p>`:\\\"\\\"}\\n      <p class=\\\"film-facts\\\">${f.map(h=>`<span>${c(h)}</span>`).join(\\\"\\\")}${a.tags.map(h=>`<b>${c(h)}</b>`).join(\\\"\\\")}</p>\\n      <div class=\\\"film-actions\\\">\\n        ${i?`<a class=\\\"btn btn-primary play\\\" href=\\\"${p}\\\">${u(\\\"play\\\")}${l?\\\"Resume from \\\"+ut(l):\\\"Play\\\"}</a>`:\\\"\\\"}\\n        ${l?`<button class=\\\"btn\\\" id=\\\"restart\\\">${u(\\\"restart\\\")}Start over</button>`:\\\"\\\"}\\n        ${m.disable_video_download?\\\"\\\":`<a class=\\\"btn\\\" href=\\\"${c(n)}\\\" download>${u(\\\"download\\\")}Download</a>\\n        <button class=\\\"btn\\\" id=\\\"copy-link\\\">${u(\\\"link\\\")}Copy link</button>\\n        ${Ye(e,n)}`}\\n      </div>\\n      <p class=\\\"film-file\\\">${c(e.name)}</p>\\n      <p class=\\\"film-note\\\" id=\\\"film-subs\\\" hidden></p>\\n      ${g?`<p class=\\\"film-note\\\">Browsers can't play every ${c(A(e).toUpperCase())} file. If it doesn't play, use \\\\u201COpen in\\\\u201D.</p>`:\\\"\\\"}\\n    </div>\\n  </section>\\n  <section class=\\\"film-more\\\" id=\\\"film-more\\\" hidden></section>\\n</div>`,d(\\\"#copy-link\\\")?.addEventListener(\\\"click\\\",()=>he(n)),d(\\\"#restart\\\")?.addEventListener(\\\"click\\\",()=>{$e(J(),0,0),j(we()+\\\"&play=1\\\")}),Ue(e).then(h=>{t!==k||!h.length||(d(\\\"#film-subs\\\").textContent=\\\"Subtitle files: \\\"+h.map(T=>T.name).join(\\\", \\\"),d(\\\"#film-subs\\\").hidden=!1)}).catch(()=>{}),Q(\\\"video\\\").then(h=>{const T=h.filter(r=>r.name!==e.name);if(t!==k||!T.length)return;const P=h.findIndex(r=>r.name===e.name),D=h.slice(P+1).concat(h.slice(0,Math.max(P,0))).slice(0,40),o=d(\\\"#film-more\\\");o.innerHTML='<h2>More in this folder</h2><div class=\\\"film-row\\\">'+D.map(r=>{const w=Y(r.name),$=ce(r);return`<a class=\\\"tile\\\" href=\\\"${c(r.href)}\\\" title=\\\"${c(r.name)}\\\"><span class=\\\"tile-media\\\">${u(\\\"video\\\")}${$?`<img loading=\\\"lazy\\\" decoding=\\\"async\\\" src=\\\"${c($)}\\\" alt=\\\"\\\" onerror=\\\"this.remove()\\\">`:\\\"\\\"}<span class=\\\"tile-play\\\">${u(\\\"play\\\")}</span></span>\\n  <span class=\\\"tile-body\\\"><span class=\\\"tile-name\\\">${c(w.sub||w.title)}</span><span class=\\\"tile-meta\\\">${c([w.episode||w.year,m.display_size?z(r.size):\\\"\\\"].filter(Boolean).join(\\\" \\\\xB7 \\\"))}</span></span></a>`}).join(\\\"\\\")+\\\"</div>\\\",o.hidden=!1}).catch(()=>{})}function gt(e,t){const n=document.createElement(\\\"div\\\");n.className=\\\"theater\\\",n.innerHTML=`<div class=\\\"stage\\\" id=\\\"preview\\\"></div>\\n<div class=\\\"theater-top\\\"><button class=\\\"btn btn-ghost btn-icon\\\" id=\\\"theater-back\\\" aria-label=\\\"Back\\\">${u(\\\"back\\\")}</button><span>${c(Y(e.name).title)}</span></div>`,O().innerHTML=\\\"\\\",document.body.appendChild(n),document.body.classList.add(\\\"theater-on\\\");let a;const i=()=>{n.classList.remove(\\\"idle\\\"),clearTimeout(a),a=setTimeout(()=>{n.querySelector(\\\".spinner, .empty\\\")||n.classList.add(\\\"idle\\\")},3e3)},l=p=>{p.key===\\\"Escape\\\"&&!document.fullscreenElement&&!p.defaultPrevented&&Ae()};[\\\"pointermove\\\",\\\"pointerdown\\\",\\\"keydown\\\"].forEach(p=>n.addEventListener(p,i)),document.addEventListener(\\\"keydown\\\",l),i(),d(\\\"#theater-back\\\").addEventListener(\\\"click\\\",Ae),te(()=>{clearTimeout(a),document.removeEventListener(\\\"keydown\\\",l),document.body.classList.remove(\\\"theater-on\\\"),n.remove()});const s=d(\\\"#preview\\\");$t(s,e,R(e.link),t).catch(p=>{t===k&&(s.innerHTML=Z(p))})}function Ae(){document.fullscreenElement&&document.exitFullscreen().catch(()=>{}),history.state?.film?(ve=we(),history.back()):j(we(),!0)}function yt(e,t){const n=re(e),a=R(e.link),i=fe[e.mimeType],l=n===\\\"audio\\\"&&m.disable_audio_download,s=[i?i.name:A(e).toUpperCase(),z(e.size),ke(e.modifiedTime,!0)].filter(Boolean);let p=\\\"\\\";i?p=i.formats.map((g,h)=>`<a class=\\\"btn${h===0?\\\" btn-primary\\\":\\\"\\\"}\\\" href=\\\"${c(a)}&fmt=${g}\\\" download>${u(\\\"download\\\")}${g.toUpperCase()}</a>`).join(\\\"\\\"):l||(p=`<a class=\\\"btn btn-primary\\\" href=\\\"${c(a)}\\\" download>${u(\\\"download\\\")}Download</a>\\n        <button class=\\\"btn\\\" id=\\\"copy-link\\\">${u(\\\"link\\\")}Copy link</button>\\n        ${n===\\\"audio\\\"?Ye(e,a,!0):\\\"\\\"}`),d(\\\".viewer\\\").outerHTML=`<section class=\\\"viewer card\\\">\\n  <div class=\\\"viewer-head\\\">\\n    <div class=\\\"viewer-title\\\">${Te(e)}<div><h1 title=\\\"${c(e.name)}\\\">${c(e.name)}</h1><p class=\\\"muted\\\">${c(s.join(\\\" \\\\xB7 \\\"))}</p></div></div>\\n    <div class=\\\"viewer-actions\\\">${p}</div>\\n  </div>\\n  <div class=\\\"viewer-body\\\" id=\\\"preview\\\"></div>\\n</section>`,d(\\\"#copy-link\\\")?.addEventListener(\\\"click\\\",()=>he(a));const y=d(\\\"#preview\\\"),f={audio:kt,image:Lt,pdf:Mt,code:xt};i?y.innerHTML=G(i.icon,\\\"Export to download\\\",`${i.name}s can't be previewed here. Choose a format above.`):f[n]&&!(m.disable_player&&n===\\\"audio\\\")?Promise.resolve(f[n](y,e,a,t)).catch(g=>{t===k&&(y.innerHTML=Z(g))}):y.innerHTML=G(n===\\\"file\\\"?\\\"file\\\":n,\\\"No preview available\\\",l?\\\"\\\":\\\"Download the file to open it.\\\")}async function Q(e){if(L.fallback)return[];const t=location.pathname.replace(/[^/]*$/,\\\"\\\");let n=Re(\\\"p:\\\"+t);if(!n||!n.done){const i=[];let l=null,s=0;for(let p=0;p<10;p++){const y=await X(t,{page_token:l,page_index:s,password:Ee(t)});if(i.push(...y?.data?.files||[]),l=y.nextPageToken,s=(y.curPageIndex||0)+1,!l)break}n={items:i},_e.set(\\\"p:\\\"+t,{items:i,next:null,index:s,done:!0,t:Date.now()})}const a=typeof e==\\\"function\\\"?e:i=>re(i)===e;return n.items.filter(a).sort((i,l)=>i.name.localeCompare(l.name,void 0,{numeric:!0})).map(i=>({...i,href:t+encodeURIComponent(i.name)+\\\"?a=view\\\"}))}const be=/\\\\.(srt|vtt|ass|ssa)$/i;function Qe(e){if(!/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(e))return\\\"\\\";try{const t=new Intl.DisplayNames([navigator.language||\\\"en\\\"],{type:\\\"language\\\"}).of(e);return t&&t.toLowerCase()!==e.toLowerCase()?t:\\\"\\\"}catch{return\\\"\\\"}}async function Ue(e){if(H.subtitles===!1||L.fallback)return[];const t=await Q(s=>be.test(s.name));if(!t.length)return[];const n=e.name.replace(/\\\\.[^.]+$/,\\\"\\\").toLowerCase();let a=t.filter(s=>s.name.toLowerCase().startsWith(n)),i=!0;!a.length&&(await Q(\\\"video\\\")).length===1&&(a=t,i=!1);const l=(navigator.language||\\\"en\\\").slice(0,2).toLowerCase();return a.map(s=>{const p=i?s.name.slice(n.length).replace(be,\\\"\\\").replace(/^[\\\\s._-]+/,\\\"\\\"):s.name.replace(be,\\\"\\\"),y=p.split(/[\\\\s._-]+/).filter(Boolean),f=y.find(T=>Qe(T))||\\\"\\\",g=i?y.map(T=>Qe(T)||T).join(\\\" \\\"):p,h=A(s).toLowerCase()===\\\"ssa\\\"?\\\"ass\\\":A(s).toLowerCase();return{name:g||\\\"Default\\\",lang:f.toLowerCase(),type:h,url:Me(s.link)}}).sort((s,p)=>p.lang.startsWith(l)-s.lang.startsWith(l)||s.name.localeCompare(p.name))}function wt(e){const t=n=>{const[a,i,l]=n.trim().split(\\\":\\\");return a.padStart(2,\\\"0\\\")+\\\":\\\"+i+\\\":\\\"+l.padEnd(6,\\\"0\\\")};return`WEBVTT\\n\\n`+e.split(`\\n`).filter(n=>/^Dialogue:/.test(n)).map(n=>{const a=n.slice(9).split(\\\",\\\");return{start:t(a[1]),end:t(a[2]),text:a.slice(9).join(\\\",\\\").replace(/\\\\{[^}]*\\\\}/g,\\\"\\\").replace(/\\\\\\\\N/gi,`\\n`).replace(/\\\\\\\\h/g,\\\" \\\").trim()}}).filter(n=>n.text).sort((n,a)=>n.start<a.start?-1:1).map(n=>`${n.start} --> ${n.end}\\n${n.text}\\n`).join(`\\n`)}const Fe=new Map;async function bt(e){return Fe.has(e.url)||Fe.set(e.url,fetch(e.url).then(t=>t.ok?t.text():Promise.reject(new Error(t.status))).then(t=>(t=t.replace(/^\\\\uFEFF/,\\\"\\\").replace(/\\\\r\\\\n?/g,`\\n`),e.type===\\\"ass\\\"&&(t=wt(t)),e.type===\\\"srt\\\"&&(t=`WEBVTT\\n\\n`+t.replace(/(\\\\d\\\\d:\\\\d\\\\d:\\\\d\\\\d),(\\\\d{3})/g,\\\"$1.$2\\\")),URL.createObjectURL(new Blob([t],{type:\\\"text/vtt\\\"})))).catch(()=>null)),Fe.get(e.url)}async function et(e){const t=await Promise.all(e.map(bt));return e.map((n,a)=>({...n,vtt:t[a]})).filter(n=>n.vtt)}const Oe=(e,t,n)=>Promise.race([e.catch(()=>n),new Promise(a=>setTimeout(()=>a(n),t))]),Ve=\\\"gdi-pos\\\";function Be(e){try{return(JSON.parse(localStorage.getItem(Ve))||{})[e]||0}catch{return 0}}function $e(e,t,n){try{const a=JSON.parse(localStorage.getItem(Ve))||{};delete a[e],t>5&&n&&t<n-10&&(a[e]=Math.floor(t));const i=Object.keys(a);i.length>100&&delete a[i[0]],localStorage.setItem(Ve,JSON.stringify(a))}catch{}}const J=()=>location.pathname+(L.fallback?\\\"?id=\\\"+L.id:\\\"\\\");function ee(e){if(H.remember_position===!1)return;const t=J();let n=0;const a=()=>{const i=Be(t);i&&i<e.duration-10&&(e.currentTime=i)};e.localName===\\\"movi-player\\\"||(e.readyState>=1?a():e.addEventListener(\\\"loadedmetadata\\\",a,{once:!0})),e.addEventListener(\\\"timeupdate\\\",()=>{!e.paused&&Date.now()-n>4e3&&(n=Date.now(),$e(J(),e.currentTime,e.duration))}),e.addEventListener(\\\"ended\\\",()=>$e(J(),0,0))}async function $t(e,t,n,a){const i=m.poster||ce(t,!0),l=/\\\\.m3u8$/i.test(t.name);let s=H.player||\\\"movi\\\";s===\\\"movi\\\"&&(l||!window.VideoDecoder)&&(s=\\\"artplayer\\\");const p=t.mimeType&&t.mimeType.startsWith(\\\"video/\\\")&&!/matroska|x-msvideo|x-ms-wmv/.test(t.mimeType)?t.mimeType:\\\"video/mp4\\\",y=()=>C(\\\"https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js\\\");e.innerHTML='<div class=\\\"spinner\\\"></div>';const f=getComputedStyle(document.documentElement).getPropertyValue(\\\"--accent\\\").trim()||\\\"#2e90d1\\\",g=o=>{const r=o.play();r&&r.catch&&r.catch(()=>{})},h=await Oe(Ue(t),4e3,[]);if(a!==k)return;const T=(o,r=0)=>o.map((w,$)=>'<track kind=\\\"subtitles\\\" label=\\\"'+c(w.name)+'\\\" srclang=\\\"'+c(w.lang||\\\"und\\\")+'\\\" src=\\\"'+c(w.vtt)+'\\\"'+($===r?\\\" default\\\":\\\"\\\")+\\\">\\\").join(\\\"\\\"),P=(o,r)=>'<video id=\\\"'+o+'\\\" class=\\\"video\\\" playsinline controls preload=\\\"metadata\\\"'+(i?' poster=\\\"'+c(i)+'\\\"':\\\"\\\")+'><source src=\\\"'+c(n)+'\\\" type=\\\"'+(l?\\\"application/x-mpegURL\\\":c(p))+'\\\">'+T(r)+\\\"</video>\\\";if(s===\\\"artplayer\\\"){e.innerHTML='<div id=\\\"art\\\" class=\\\"art-box\\\"></div>';try{await Promise.all([C(\\\"https://cdn.jsdelivr.net/npm/artplayer@\\\"+(H.artplayer_version||\\\"5.4.0\\\")+\\\"/dist/artplayer.js\\\"),l?y():null])}catch{e.innerHTML=P(\\\"video\\\",[]);return}if(a!==k)return;const o=Object.assign(document.createElement(\\\"input\\\"),{type:\\\"file\\\",accept:\\\".srt,.vtt,.ass,.ssa\\\",hidden:!0});e.appendChild(o);const r=[[\\\"Small\\\",\\\"18px\\\"],[\\\"Medium\\\",\\\"24px\\\"],[\\\"Large\\\",\\\"32px\\\"],[\\\"Huge\\\",\\\"42px\\\"]],w=[];h.length&&w.push({name:\\\"subs\\\",width:260,html:\\\"Subtitle\\\",tooltip:h[0].name,icon:u(\\\"file\\\",\\\"sm\\\"),selector:[{html:\\\"Off\\\",off:!0},...h.map((v,M)=>({html:c(v.name),default:M===0,url:v.url,type:v.type}))],onSelect(v){return v.off?$.subtitle.show=!1:($.subtitle.switch(v.url,{name:v.html,type:v.type}),$.subtitle.show=!0),v.html}}),w.push({html:\\\"Subtitle size\\\",tooltip:\\\"Medium\\\",icon:u(\\\"file\\\",\\\"sm\\\"),selector:r.map(([v,M])=>({html:v,default:v===\\\"Medium\\\",px:M})),onSelect(v){return $.subtitle.style({fontSize:v.px}),v.html}}),w.push({html:\\\"Load subtitle from device\\\",icon:u(\\\"download\\\",\\\"sm\\\"),onClick(){return o.click(),\\\"Choose\\\\u2026\\\"}});const $=new window.Artplayer({container:\\\"#art\\\",url:n,poster:i,title:t.name,theme:f,volume:.8,type:l?\\\"m3u8\\\":\\\"\\\",lang:(navigator.language||\\\"en\\\").toLowerCase(),setting:!0,settings:w,playbackRate:!0,aspectRatio:!0,flip:!0,subtitleOffset:!0,pip:!0,screenshot:!0,fullscreen:!0,fullscreenWeb:!1,miniProgressBar:!0,mutex:!0,hotkey:!0,fastForward:!0,lock:!0,gesture:!0,autoOrientation:!0,playsInline:!0,airplay:!0,backdrop:!0,autoSize:!1,autoMini:!1,moreVideoAttr:{preload:\\\"metadata\\\"},subtitle:h.length?{url:h[0].url,type:h[0].type,name:h[0].name,escape:!0,encoding:\\\"utf-8\\\",style:{fontSize:\\\"24px\\\",textShadow:\\\"0 1px 3px #000, 0 0 6px #000\\\"}}:{},customType:{m3u8(v,M,x){if(window.Hls&&window.Hls.isSupported()){x.hls&&x.hls.destroy();const b=new window.Hls;b.loadSource(M),b.attachMedia(v),x.hls=b,x.on(\\\"destroy\\\",()=>b.destroy())}else v.src=M}}});o.addEventListener(\\\"change\\\",()=>{const v=o.files[0];if(!v)return;const M=(v.name.match(be)||[])[1]||\\\"srt\\\";$.subtitle.switch(URL.createObjectURL(v),{name:v.name,type:M.toLowerCase()===\\\"ssa\\\"?\\\"ass\\\":M.toLowerCase()}),$.subtitle.show=!0,$.notice.show=\\\"Subtitle: \\\"+v.name,o.value=\\\"\\\"}),$.on(\\\"ready\\\",()=>{ee($.video),g($)}),te(()=>$.destroy(!1));return}const D=h.length&&s!==\\\"jwplayer\\\"?await Oe(et(h),5e3,[]):[];if(a===k)if(s===\\\"movi\\\"){const o=\\\"https://cdn.jsdelivr.net/npm/movi-player@\\\"+(H.movi_version||\\\"0.4.1\\\")+\\\"/dist/\\\";try{await C(o+\\\"element.slim.global.js\\\")}catch{e.innerHTML=P(\\\"video\\\",D);return}if(a!==k)return;d(\\\".theater-top\\\")?.remove();const r=document.createElement(\\\"movi-player\\\"),w={class:\\\"art-box\\\",controls:\\\"\\\",playsinline:\\\"\\\",preload:\\\"auto\\\",wasmurl:o+\\\"movi.wasm\\\",fallback:\\\"native\\\",autoplay:\\\"\\\",showtitle:\\\"\\\",titlemode:\\\"both back\\\",theme:\\\"dark\\\",themecolor:f,subtitlepicker:\\\"\\\",thumb:\\\"\\\",persist:\\\"volume muted speed audiolang subtitlelang\\\",persistkey:\\\"gdi\\\"};for(const[b,_]of Object.entries(w))r.setAttribute(b,_);const $=(navigator.language||\\\"en\\\").slice(0,2).toLowerCase(),v=(b,_,ne)=>{const ae=Y(b.name),ie=m.poster||ce(b,!0),me=H.remember_position===!1?0:Be(J());r.setAttribute(\\\"title\\\",[ae.title,ae.episode,ae.sub].filter(Boolean).join(\\\" \\\\xB7 \\\")),ie?r.setAttribute(\\\"poster\\\",ie):r.removeAttribute(\\\"poster\\\"),me?r.setAttribute(\\\"startat\\\",me):r.removeAttribute(\\\"startat\\\");const q=_.findIndex(V=>!V.lang||V.lang.startsWith($));if(!ne){r.innerHTML=T(_,q),r.src=R(b.link);return}r.innerHTML=\\\"\\\",r.source({video:{src:R(b.link)},subtitles:_.map(V=>({src:V.vtt,lang:V.lang||\\\"und\\\",label:V.name,format:\\\"vtt\\\"}))}),q>=0&&r.addEventListener(\\\"loadeddata\\\",()=>r.selectSubtitleLang(_[q].lang||\\\"und\\\"),{once:!0})};v(t,D),ee(r),e.replaceChildren(r),r.addEventListener(\\\"back\\\",b=>{b.preventDefault(),Ae()}),te(()=>{r.pause(),r.remove()});const M=(await Q(\\\"video\\\").catch(()=>[])).filter(b=>A(b)!==\\\"m3u8\\\"),x=M.findIndex(b=>b.name===t.name);if(a!==k||x<0||M.length<2)return;Y(t.name).episode&&r.setAttribute(\\\"autoadvance\\\",\\\"5\\\"),r.playlist=M.map(b=>({title:Y(b.name).title,poster:ce(b)||void 0})),r.playlistIndex=x,r.addEventListener(\\\"itemchange\\\",async b=>{b.preventDefault();const _=M[b.detail.index];if(!_||_.name===ue(location.pathname.split(\\\"/\\\").pop()))return;H.remember_position!==!1&&!r.ended&&$e(J(),r.currentTime,r.duration),r.pause(),history.replaceState(history.state,\\\"\\\",_.href+\\\"&play=1\\\"),L=Ce(),W={key:location.pathname,file:_,t:Date.now()},F(_.name);const ne=await Oe(Ue(_).then(et),5e3,[]);a!==k||W.file!==_||(v(_,ne,!0),r.playlistIndex=b.detail.index,g(r))})}else s===\\\"videojs\\\"?(e.innerHTML='<video id=\\\"vjs\\\" class=\\\"video-js vjs-big-play-centered\\\" controls preload=\\\"metadata\\\"'+(i?' poster=\\\"'+c(i)+'\\\"':\\\"\\\")+'><source src=\\\"'+c(n)+'\\\" type=\\\"'+(l?\\\"application/x-mpegURL\\\":c(p))+'\\\">'+T(D)+\\\"</video>\\\",xe(\\\"https://vjs.zencdn.net/\\\"+H.videojs_version+\\\"/video-js.css\\\"),C(\\\"https://vjs.zencdn.net/\\\"+H.videojs_version+\\\"/video.min.js\\\").then(()=>{const o=window.videojs(\\\"vjs\\\",{playbackRates:[.5,.75,1,1.25,1.5,2],controlBar:{pictureInPictureToggle:!0}});te(()=>o.dispose()),o.ready(()=>{const r=o.tech(!0).el();ee(r),g(r)})})):s===\\\"dplayer\\\"?(e.innerHTML='<div id=\\\"dplayer\\\"></div>',xe(\\\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.css\\\"),(l?y():Promise.resolve()).then(()=>C(\\\"https://cdn.jsdelivr.net/npm/dplayer@1.27.1/dist/DPlayer.min.js\\\")).then(()=>{const o=new window.DPlayer({container:d(\\\"#dplayer\\\"),screenshot:!0,hotkey:!0,playbackSpeed:[.5,.75,1,1.25,1.5,2],theme:f,video:{url:n,pic:i,type:l?\\\"hls\\\":\\\"auto\\\"},subtitle:D[0]?{url:D[0].vtt,type:\\\"webvtt\\\",fontSize:\\\"24px\\\"}:void 0});te(()=>o.destroy()),ee(o.video),g(o)})):s===\\\"jwplayer\\\"?(e.innerHTML='<div id=\\\"jw\\\"></div>',C(\\\"https://ssl.p.jwpcdn.com/player/v/\\\"+H.jwplayer_version+\\\"/jwplayer.js\\\").then(()=>window.jwplayer(\\\"jw\\\").setup({file:n,type:l?\\\"hls\\\":\\\"mp4\\\",image:i,width:\\\"100%\\\",height:\\\"100%\\\",autostart:!0,title:t.name,playbackRateControls:!0,tracks:h.filter(o=>o.type!==\\\"ass\\\").map((o,r)=>({file:o.url,label:o.name,kind:\\\"captions\\\",default:r===0}))}))):s===\\\"native\\\"?(e.innerHTML=P(\\\"video\\\",D),ee(d(\\\"#video\\\")),g(d(\\\"#video\\\"))):(e.innerHTML=P(\\\"plyr\\\",D),ee(d(\\\"#plyr\\\")),g(d(\\\"#plyr\\\")),xe(\\\"https://cdn.plyr.io/\\\"+H.plyr_io_version+\\\"/plyr.css\\\"),C(\\\"https://cdn.plyr.io/\\\"+H.plyr_io_version+\\\"/plyr.polyfilled.js\\\").then(()=>{a===k&&te((o=>()=>o.destroy())(new window.Plyr(\\\"#plyr\\\",{keyboard:{focused:!0,global:!0},settings:[\\\"captions\\\",\\\"quality\\\",\\\"speed\\\",\\\"loop\\\"],controls:[\\\"play-large\\\",\\\"rewind\\\",\\\"play\\\",\\\"fast-forward\\\",\\\"progress\\\",\\\"current-time\\\",\\\"duration\\\",\\\"mute\\\",\\\"volume\\\",\\\"captions\\\",\\\"settings\\\",\\\"pip\\\",\\\"airplay\\\",\\\"fullscreen\\\"],captions:{active:D.length>0,update:!0,language:\\\"auto\\\"},speed:{selected:1,options:[.5,.75,1,1.25,1.5,2]}})))}).catch(()=>{}))}async function kt(e,t,n,a){const i=m.audioposter?`<img src=\\\"${c(m.audioposter)}\\\" alt=\\\"\\\">`:u(\\\"audio\\\");e.innerHTML=`<div class=\\\"audio\\\">\\n  <div class=\\\"audio-cover\\\">${i}</div>\\n  <div class=\\\"audio-main\\\">\\n    <div class=\\\"audio-name\\\" id=\\\"audio-name\\\">${c(t.name)}</div>\\n    <audio id=\\\"audio\\\" controls preload=\\\"metadata\\\" src=\\\"${c(n)}\\\"></audio>\\n  </div>\\n</div><ol class=\\\"playlist\\\" id=\\\"playlist\\\" hidden></ol>`;const l=d(\\\"#audio\\\");let s=[];try{s=await Q(\\\"audio\\\")}catch{return}if(a!==k||s.length<2)return;let p=s.findIndex(h=>h.name===t.name);const y=d(\\\"#playlist\\\"),f=()=>{y.innerHTML=s.map((h,T)=>`<li class=\\\"${T===p?\\\"active\\\":\\\"\\\"}\\\" data-i=\\\"${T}\\\">${u(T===p?\\\"play\\\":\\\"audio\\\",\\\"sm\\\")}<span>${c(h.name)}</span><span class=\\\"muted\\\">${c(z(h.size))}</span></li>`).join(\\\"\\\")},g=h=>{p=h,l.src=R(s[h].link),d(\\\"#audio-name\\\").textContent=s[h].name,history.replaceState(null,\\\"\\\",s[h].href),F(s[h].name),l.play().catch(()=>{}),f()};y.hidden=!1,f(),y.addEventListener(\\\"click\\\",h=>{const T=h.target.closest(\\\"li\\\");T&&g(+T.dataset.i)}),l.addEventListener(\\\"ended\\\",()=>{p<s.length-1&&g(p+1)})}async function Lt(e,t,n,a){e.classList.add(\\\"media\\\"),e.innerHTML=`<figure class=\\\"image-view\\\">\\n  <button class=\\\"nav-btn prev\\\" hidden title=\\\"Previous (\\\\u2190)\\\">${u(\\\"left\\\")}</button>\\n  <img id=\\\"img\\\" src=\\\"${c(n)}&inline=true\\\" alt=\\\"${c(t.name)}\\\">\\n  <button class=\\\"nav-btn next\\\" hidden title=\\\"Next (\\\\u2192)\\\">${u(\\\"right\\\")}</button>\\n</figure>`,d(\\\"#img\\\").addEventListener(\\\"click\\\",f=>f.target.classList.toggle(\\\"zoom\\\"));let i=[];try{i=await Q(\\\"image\\\")}catch{return}if(a!==k||i.length<2)return;const l=i.findIndex(f=>f.name===t.name),s=i[l-1],p=i[l+1];if(s){const f=d(\\\".nav-btn.prev\\\");f.hidden=!1,f.onclick=()=>j(s.href,!0)}if(p){const f=d(\\\".nav-btn.next\\\");f.hidden=!1,f.onclick=()=>j(p.href,!0)}const y=f=>{if(a!==k)return document.removeEventListener(\\\"keydown\\\",y);/INPUT|TEXTAREA/.test(document.activeElement?.tagName)||(f.key===\\\"ArrowLeft\\\"&&s&&j(s.href,!0),f.key===\\\"ArrowRight\\\"&&p&&j(p.href,!0))};document.addEventListener(\\\"keydown\\\",y),[s,p].forEach(f=>{f&&(new Image().src=R(f.link)+\\\"&inline=true\\\")})}function Mt(e,t,n){e.classList.add(\\\"media\\\"),e.innerHTML=`<iframe class=\\\"pdf\\\" src=\\\"${c(n)}&inline=true\\\" title=\\\"${c(t.name)}\\\"></iframe>`}async function xt(e,t,n,a){if((+t.size||0)>2*1024*1024){e.innerHTML=G(\\\"code\\\",\\\"File too large to preview\\\",\\\"Files over 2 MB must be downloaded.\\\");return}e.innerHTML='<div class=\\\"spinner\\\"></div>';try{const l=await fetch(Me(t.link));if(!l.ok)throw new Error(\\\"Could not load the file (\\\"+l.status+\\\")\\\");const s=await l.text();if(a!==k)return;const p=A(t);if(p===\\\"md\\\"||p===\\\"markdown\\\")e.innerHTML='<div class=\\\"markdown\\\" id=\\\"md\\\"></div>',await Je(d(\\\"#md\\\"),s);else{const y=s.replace(/\\\\r\\\\n?/g,`\\n`).replace(/\\\\n$/,\\\"\\\").split(`\\n`);e.innerHTML=`<pre class=\\\"code\\\"><code>${y.map(f=>`<span class=\\\"ln\\\">${c(f)||\\\" \\\"}</span>`).join(\\\"\\\")}</code></pre>`}}catch(l){a===k&&(e.innerHTML=Z(l))}}const de={entries:[],mount(){const e=document.createElement(\\\"details\\\");e.className=\\\"debug\\\",e.innerHTML=`<summary>${u(\\\"bug\\\",\\\"sm\\\")}Debug <span class=\\\"badge\\\" id=\\\"dbg-n\\\">0</span></summary><div id=\\\"dbg-log\\\"></div>`,document.body.appendChild(e);const t=window.fetch.bind(window);window.fetch=async(n,a)=>{const i=typeof n==\\\"string\\\"?n:n.url,l=performance.now();try{const s=await t(n,a);return de.add(s.ok?\\\"ok\\\":\\\"err\\\",`${a?.method||\\\"GET\\\"} ${i} \\\\u2192 ${s.status} (${Math.round(performance.now()-l)} ms)`),s}catch(s){throw de.add(\\\"err\\\",`${i} failed: ${s.message}`),s}},window.addEventListener(\\\"error\\\",n=>de.add(\\\"err\\\",n.message)),window.addEventListener(\\\"unhandledrejection\\\",n=>de.add(\\\"err\\\",String(n.reason)))},add(e,t){this.entries.push(`<div class=\\\"dbg ${e}\\\"><time>${new Date().toLocaleTimeString()}</time>${c(t)}</div>`);const n=d(\\\"#dbg-log\\\");n&&(n.innerHTML=this.entries.slice(-200).join(\\\"\\\"),n.scrollTop=n.scrollHeight);const a=d(\\\"#dbg-n\\\");a&&(a.textContent=this.entries.length)}},Tt=document.getElementById(\\\"app\\\"),qe=[];function te(e){qe.push(e)}function pe(){for(k++;qe.length;)try{qe.pop()()}catch{}L=Ce(),je(),K(!1),rt();const e={home:We,list:ct,search:dt,file:ht};try{(e[L.page]||We)()}catch(t){O().innerHTML=Z(t)}}function tt(){ot(),pe()}document.readyState===\\\"loading\\\"?document.addEventListener(\\\"DOMContentLoaded\\\",tt):tt()})();\\n\",\"css\":\":root{--accent: #2e90d1;--radius: 14px;--radius-sm: 10px;--font: ui-sans-serif, system-ui, -apple-system, \\\"Segoe UI Variable Text\\\", \\\"Segoe UI\\\", Roboto, \\\"Helvetica Neue\\\", Arial, sans-serif;--mono: ui-monospace, SFMono-Regular, Menlo, Consolas, \\\"Liberation Mono\\\", monospace;--ease: cubic-bezier(.2, .8, .2, 1);--bg: #fbfbfc;--surface: #ffffff;--surface-2: #f2f3f5;--surface-hover: #f5f6f7;--border: #e8e9ec;--text: #1d1f23;--muted: #6b6f77;--shadow: 0 1px 2px rgba(20, 22, 26, .04);--shadow-lg: 0 12px 32px rgba(20, 22, 26, .12);--topbar: rgba(251, 251, 252, .82);--accent-soft: color-mix(in srgb, var(--accent) 11%, transparent);--accent-text: color-mix(in srgb, var(--accent) 72%, #000);color-scheme:light}:root[data-theme=dark]{--bg: #1b1c1f;--surface: #232528;--surface-2: #2b2d31;--surface-hover: #27292d;--border: #34373c;--text: #eeeff1;--muted: #a3a7ae;--shadow: 0 1px 2px rgba(0, 0, 0, .16);--shadow-lg: 0 14px 36px rgba(0, 0, 0, .34);--topbar: rgba(27, 28, 31, .82);--accent-soft: color-mix(in srgb, var(--accent) 20%, transparent);--accent-text: color-mix(in srgb, var(--accent) 62%, #fff);color-scheme:dark}*,*:before,*:after{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;min-height:100vh;display:flex;flex-direction:column;font:14px/1.5 var(--font);color:var(--text);background:var(--bg);-webkit-font-smoothing:antialiased}#app{display:contents}a{color:inherit;text-decoration:none}button,input,select{font:inherit;color:inherit}h1,h2,h3{margin:0;letter-spacing:-.01em}[hidden]{display:none!important}.muted{color:var(--muted)}.container{width:100%;max-width:1240px;margin:0 auto;padding:0 24px}main.container{flex:1;padding-top:24px;padding-bottom:40px}::selection{background:var(--accent-soft)}.i{width:18px;height:18px;flex:none}.i.sm{width:15px;height:15px}[class*=t-].i,.tile-media{color:var(--muted)}.i.t-folder{color:var(--accent)}.t-folder path{fill:color-mix(in srgb,var(--accent) 16%,transparent)}.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--text);font-weight:500;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s,transform .1s,box-shadow .15s}.btn:hover{background:var(--surface-hover)}.btn:active{transform:translateY(1px)}.btn:focus-visible,.input:focus-visible,.check:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.btn:disabled{opacity:.6;cursor:progress}.btn-primary{background:var(--text);border-color:transparent;color:var(--bg)}.btn-primary:hover{background:color-mix(in srgb,var(--text) 86%,var(--bg))}.btn-ghost{background:transparent;border-color:transparent}.btn-ghost:hover{background:var(--surface-2)}.btn-ghost.active{background:var(--surface-2);color:var(--text)}.btn-icon{width:36px;padding:0}.btn-sm{height:32px;padding:0 10px;font-size:13px}.btn-sm.btn-icon{width:32px}.btn-block{width:100%}.input,.field input{width:100%;height:40px;padding:0 12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);outline:none;transition:border-color .15s,box-shadow .15s}.input:focus,.field input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}.check{width:16px;height:16px;margin:0;accent-color:var(--accent);cursor:pointer}kbd{font:500 11px var(--mono);padding:2px 6px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);color:var(--muted)}.topbar{position:relative;z-index:30;background:var(--topbar);backdrop-filter:saturate(180%) blur(14px);-webkit-backdrop-filter:saturate(180%) blur(14px)}body.fixed-header .topbar{position:sticky;top:0}.topbar-inner{max-width:1240px;margin:0 auto;height:64px;padding:0 24px;display:flex;align-items:center;gap:12px}.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15.5px;min-width:0;flex:none}.brand-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}.brand-mark{width:30px;height:30px;border-radius:9px;flex:none;background:var(--accent);position:relative}.brand-mark:after{content:\\\"\\\";position:absolute;inset:8px 7px;border-radius:3px;background:#fffffff2;clip-path:polygon(0 0,40% 0,52% 18%,100% 18%,100% 100%,0 100%)}.search{flex:1;max-width:520px;margin-left:auto;position:relative;display:flex;align-items:center;height:40px;padding:0 10px 0 12px;gap:8px;border:1px solid transparent;border-radius:12px;background:var(--surface-2);transition:border-color .15s,box-shadow .15s,background .15s}.search:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft);background:var(--surface)}.search>.i{color:var(--muted)}.search input{flex:1;min-width:0;border:0;outline:0;background:transparent;height:100%}.search input::-webkit-search-cancel-button{display:none}.search:focus-within kbd{display:none}.top-actions{display:flex;align-items:center;gap:4px}.drive-btn{max-width:240px}.drive-name{overflow:hidden;text-overflow:ellipsis}.progress{position:absolute;left:0;bottom:-1px;height:2px;width:0;background:var(--accent);opacity:0;transition:opacity .3s}.progress.on{opacity:1;width:100%;animation:progress 1.2s var(--ease) infinite}@keyframes progress{0%{transform:scaleX(0);transform-origin:left}50%{transform:scaleX(1);transform-origin:left}51%{transform-origin:right}to{transform:scaleX(0);transform-origin:right}}.menu{position:relative}.menu-pop{position:absolute;top:calc(100% + 6px);left:0;min-width:220px;max-height:60vh;overflow:auto;padding:6px;border:1px solid var(--border);border-radius:12px;background:var(--surface);box-shadow:var(--shadow-lg);opacity:0;transform:translateY(-4px) scale(.98);pointer-events:none;transition:opacity .15s,transform .15s var(--ease);z-index:40}.menu-pop.right{left:auto;right:0}.menu.open .menu-pop{opacity:1;transform:none;pointer-events:auto}.menu-item{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;white-space:nowrap}.menu-item:hover{background:var(--surface-2)}.menu-item.active{background:var(--accent-soft);color:var(--accent-text)}.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow)}.crumbs{display:flex;align-items:center;flex-wrap:wrap;gap:2px;margin-bottom:14px;font-size:13.5px}.crumb{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:8px;color:var(--muted);max-width:260px}.crumb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}a.crumb:hover{background:var(--surface-2);color:var(--text)}.crumb.current{color:var(--text);font-weight:600}.crumbs .sep{width:14px;height:14px;color:var(--muted);opacity:.6}.hero{padding:40px 0 26px}.hero h1{font-size:clamp(26px,3.4vw,34px);font-weight:650;letter-spacing:-.022em}.hero p{margin:6px 0 0}.drive-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.drive-card{display:flex;align-items:center;gap:14px;padding:18px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow);transition:transform .18s var(--ease),border-color .18s,box-shadow .18s}.drive-card:hover{background:var(--surface-hover)}.drive-card-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:var(--accent-soft);color:var(--accent-text)}.drive-card-icon .i{width:22px;height:22px}.drive-card-name{flex:1;font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.drive-card .chev{color:var(--muted);transition:transform .18s}.drive-card:hover .chev{transform:translate(3px);color:var(--accent)}.page-head{margin:6px 0 16px}.page-head h1{font-size:22px;font-weight:700}.toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}.toolbar-right{display:flex;align-items:center;gap:8px}.filter{display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;flex:1;max-width:320px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.filter:focus-within{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}.filter .i{color:var(--muted)}.filter input{border:0;outline:0;background:transparent;flex:1;min-width:0}.count{font-size:13px;white-space:nowrap}.select{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 4px 0 10px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--muted)}.select select{border:0;background:transparent;outline:0;height:100%;color:var(--text);cursor:pointer;padding-right:4px}.select select option{background:var(--surface)}.segmented{display:inline-flex;padding:2px;gap:2px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface)}.segmented .btn{height:30px;width:32px;border-radius:7px}.listing.card{background:transparent;border:0;border-radius:0;box-shadow:none}.list-head,.row{display:grid;grid-template-columns:22px minmax(0,1fr) 90px 110px 76px;align-items:center;gap:12px 18px;padding:0 12px}.list-head{height:38px;font-size:12.5px;color:var(--muted);border-bottom:1px solid var(--border)}.row{min-height:56px;border-bottom:1px solid color-mix(in srgb,var(--border) 65%,transparent);transition:background .12s}.row:hover{background:var(--surface-hover)}.row.selected{background:var(--accent-soft)}.row-name{display:flex;align-items:center;gap:12px;min-width:0;padding:12px 0;font-weight:500}.row-name span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row-name .i{width:20px;height:20px}.col-size,.col-date{font-size:13px;white-space:nowrap}.col-size{text-align:right}.row-acts{display:flex;justify-content:flex-end;gap:2px;opacity:0;transition:opacity .12s}.row:hover .row-acts,.row:focus-within .row-acts{opacity:1}.act{width:32px;height:32px;color:var(--muted)}.act:hover{color:var(--text)}.listing.grid #items{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:22px 18px;padding-top:4px}.tile{position:relative;display:flex;flex-direction:column;min-width:0}.tile-media{position:relative;display:grid;place-items:center;aspect-ratio:16 / 10;border-radius:12px;background:var(--surface-2);overflow:hidden;transition:filter .18s}.tile.selected .tile-media{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--accent)}.tile-media>.i{width:34px;height:34px;opacity:.8}.tile-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .4s var(--ease)}.tile:hover .tile-media img{transform:scale(1.03)}.tile-play{position:absolute;display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:#141518b8;color:#fff;opacity:0;transition:opacity .18s}.tile:hover .tile-play,.tile:focus-within .tile-play{opacity:1}.tile-play .i{width:17px;height:17px;fill:#fff;margin-left:2px}.tile-body{display:grid;grid-template-columns:minmax(0,1fr);gap:2px;padding:9px 2px 0}.tile-name{font-weight:500;font-size:13.5px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}.tile.folder{flex-direction:row;align-items:center;background:var(--surface);border:1px solid var(--border);border-radius:12px}.tile.folder:hover{background:var(--surface-hover)}.tile.folder{align-self:start}.tile.folder+.tile:not(.folder){grid-column-start:1}.tile.folder .tile-media{aspect-ratio:auto;width:40px;height:40px;margin:11px 0 11px 12px;border-radius:10px;background:transparent;flex:none}.tile.folder .tile-media>.i{width:24px;height:24px;opacity:1}.tile.folder .tile-body{flex:1;min-width:0;padding:10px 12px 10px 8px}.tile-meta{font-size:12px;color:var(--muted);min-height:18px}.tile-acts{position:absolute;top:8px;right:8px;display:flex;gap:4px;opacity:0;transition:opacity .15s}.tile:hover .tile-acts,.tile:focus-within .tile-acts{opacity:1}.tile-acts .act{background:var(--surface);box-shadow:var(--shadow);color:var(--text)}.tile .check{position:absolute;top:10px;left:10px;z-index:2;width:18px;height:18px;opacity:0;transition:opacity .15s}.tile:hover .check,.tile .check:checked,.tile .check:focus-visible{opacity:1}.empty{display:flex;flex-direction:column;align-items:center;text-align:center;padding:56px 20px;gap:8px;color:var(--muted);grid-column:1 / -1}.empty .i{width:40px;height:40px;opacity:.6;margin-bottom:6px}.empty h3{color:var(--text);font-size:16px}.empty p{margin:0 0 8px;max-width:420px}.skeleton{display:contents}.sk-row{display:grid;grid-template-columns:22px 1fr 100px 130px;gap:12px;align-items:center;height:56px;padding:0 12px}.sk-row span{height:12px;border-radius:6px;background:linear-gradient(90deg,var(--surface-2),var(--surface-hover),var(--surface-2));background-size:200% 100%;animation:shimmer 1.2s linear infinite}.sk-row span:first-child{width:20px;height:20px}.listing.grid .sk-row{display:block;height:auto;aspect-ratio:16 / 10;border-radius:12px;padding:0;overflow:hidden}.listing.grid .sk-row span{display:block;height:100%;width:100%;border-radius:0}.listing.grid .sk-row span+span{display:none}@keyframes shimmer{to{background-position:-200% 0}}.spinner{width:28px;height:28px;margin:48px auto;border-radius:50%;border:3px solid var(--border);border-top-color:var(--accent);animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}.password-form{display:flex;flex-direction:column;align-items:center;gap:12px;padding:48px 20px;max-width:340px;margin:0 auto;text-align:center}.password-form>.i{width:34px;height:34px;color:var(--accent)}.alert{padding:10px 12px;border-radius:var(--radius-sm);font-size:13.5px}.alert-error{background:color-mix(in srgb,#ef4444 12%,transparent);color:#ef4444;border:1px solid color-mix(in srgb,#ef4444 30%,transparent)}.markdown{padding:22px 26px;margin:0 0 14px;line-height:1.7;overflow-wrap:anywhere}#readme-md{margin:14px 0 0}.markdown>:first-child{margin-top:0}.markdown>:last-child{margin-bottom:0}.markdown h1,.markdown h2,.markdown h3{margin:1.2em 0 .5em}.markdown a{color:var(--accent-text);text-decoration:underline;text-underline-offset:2px}.markdown img{max-width:100%;border-radius:8px}.markdown code{font-family:var(--mono);font-size:.9em;padding:2px 6px;border-radius:6px;background:var(--surface-2)}.markdown pre{padding:14px;border-radius:10px;background:var(--surface-2);overflow:auto}.markdown pre code{padding:0;background:none}.markdown blockquote{margin:0;padding-left:14px;border-left:3px solid var(--border);color:var(--muted)}.markdown table{border-collapse:collapse}.markdown th,.markdown td{border:1px solid var(--border);padding:6px 10px}.viewer{overflow:hidden}.viewer-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 20px;border-bottom:1px solid var(--border);flex-wrap:wrap}.viewer-title{display:flex;align-items:center;gap:14px;min-width:0;flex:1 1 320px}.viewer-title>.i{width:24px;height:24px}.viewer-title>div{min-width:0}.viewer-title h1{font-size:17px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.viewer-title p{margin:2px 0 0;font-size:13px}.viewer-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.viewer-body{padding:20px}.viewer-body.media{padding:0}.video,.video-js,.art-box{display:block;width:100%;aspect-ratio:16 / 9;background:#000}.plyr{--plyr-color-main: var(--accent)}.image-view{position:relative;margin:0;display:grid;place-items:center;min-height:300px;background:repeating-conic-gradient(#0000 0 25%,color-mix(in srgb,var(--text) 3%,transparent) 0 50%) 0 0 / 22px 22px,var(--surface-2)}.image-view img{display:block;max-width:100%;max-height:78vh;object-fit:contain;cursor:zoom-in}.image-view img.zoom{max-height:none;cursor:zoom-out}.nav-btn{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;display:grid;place-items:center;background:#1415188c;color:#fff;cursor:pointer;backdrop-filter:blur(6px);transition:background .15s}.nav-btn:hover{background:#141518cc}.nav-btn.prev{left:14px}.nav-btn.next{right:14px}.pdf{display:block;width:100%;height:80vh;border:0;background:#fff}.code{margin:0;max-height:75vh;overflow:auto;font:13px/1.6 var(--mono);background:var(--surface-2);border-radius:10px;padding:14px 0;counter-reset:ln}.code .ln{display:block;padding:0 16px 0 0;white-space:pre}.code .ln:before{counter-increment:ln;content:counter(ln);display:inline-block;width:48px;padding-right:14px;margin-right:14px;text-align:right;color:var(--muted);opacity:.6;border-right:1px solid var(--border);user-select:none}.audio{display:flex;align-items:center;gap:28px;padding:12px 8px}.audio-cover{width:176px;height:176px;flex:none;display:grid;place-items:center;border-radius:14px;overflow:hidden;background:var(--surface-2);color:var(--muted)}.audio-cover .i{width:52px;height:52px;stroke-width:1.4}.audio-cover img{width:100%;height:100%;object-fit:cover}.audio-main{flex:1;min-width:0}.audio-name{font-weight:600;font-size:20px;letter-spacing:-.01em;margin-bottom:18px;overflow-wrap:anywhere}.audio audio{width:100%}.playlist{list-style:none;margin:20px 0 0;padding:6px;border:1px solid var(--border);border-radius:var(--radius-sm);max-height:360px;overflow:auto}.playlist li{display:grid;grid-template-columns:18px 1fr auto;gap:10px;align-items:center;padding:8px 10px;border-radius:8px;cursor:pointer}.playlist li span:nth-child(2){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.playlist li:hover{background:var(--surface-2)}.playlist li.active{background:var(--accent-soft);color:var(--accent-text);font-weight:600}.film{position:relative}body:has(.film-backdrop) .topbar{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}body:has(.film-backdrop){overflow-x:clip}.film-backdrop{position:absolute;z-index:-1;top:-88px;left:50%;width:100vw;height:min(68vh,620px);transform:translate(-50%);overflow:hidden;pointer-events:none;-webkit-mask-image:linear-gradient(#000 20%,transparent);mask-image:linear-gradient(#000 20%,transparent)}.film-backdrop img{width:100%;height:100%;object-fit:cover;object-position:50% 25%;filter:blur(28px) saturate(1.1);transform:scale(1.12);opacity:.42}.film-main{display:grid;grid-template-columns:minmax(0,460px) minmax(0,1fr);gap:40px;align-items:center;padding:clamp(16px,5vh,56px) 0 clamp(28px,6vh,64px)}.film-poster{position:relative;display:grid;place-items:center;aspect-ratio:16 / 9;border-radius:14px;overflow:hidden;background:var(--surface-2);color:var(--muted);box-shadow:var(--shadow-lg)}.film-poster>.i{width:48px;height:48px;stroke-width:1.4}.film-poster:has(.film-play)>.i{display:none}.film-poster img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.film-play{position:absolute;display:grid;place-items:center;width:68px;height:68px;border-radius:50%;background:#141518a8;color:#fff;transition:transform .2s var(--ease),background .2s}.film-play .i{width:25px;height:25px;fill:#fff;margin-left:3px}.film-poster:hover .film-play{transform:scale(1.06);background:#141518d9}.film h1{font-size:clamp(26px,3.4vw,40px);font-weight:650;letter-spacing:-.025em;line-height:1.14;overflow-wrap:anywhere;text-wrap:balance}.film-sub{margin:6px 0 0;font-size:16px}.film-facts{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:14px 0 0;color:var(--muted);font-size:14px}.film-facts b{font-weight:500;font-size:12px;padding:1px 7px;border:1px solid color-mix(in srgb,var(--muted) 45%,transparent);border-radius:5px}.film-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:26px}.film-actions .btn{height:42px;border-radius:11px}.film-actions .btn-primary{padding:0 22px;font-weight:600}.film-actions .btn-primary.play .i{fill:currentColor;width:15px;height:15px}.film-file{margin:22px 0 0;font-size:12.5px;color:var(--muted);overflow-wrap:anywhere}.film-note{margin:8px 0 0;font-size:12.5px;color:var(--muted)}.film-more h2{font-size:17px;font-weight:600;margin-bottom:14px}.film-row{display:grid;grid-auto-flow:column;grid-auto-columns:224px;gap:18px;overflow-x:auto;padding:4px 4px 14px;margin:0 -4px;scroll-snap-type:x proximity;scrollbar-width:thin}.film-row .tile{scroll-snap-align:start}.film-row .tile-media{aspect-ratio:16 / 9}body.theater-on{overflow:hidden}body.theater-on .topbar,body.theater-on .footer,body.theater-on .quota{display:none}.theater{position:fixed;inset:0;z-index:80;background:#000;color:#fff}.theater>.stage{position:absolute;inset:0;display:grid;isolation:isolate}.theater>.stage>*{grid-area:1 / 1;min-width:0;min-height:0}.theater .art-box,.theater .video,.theater .video-js,.theater .plyr,.theater .plyr__video-wrapper,.theater .dplayer{width:100%;height:100%;aspect-ratio:auto;max-height:none}.theater .spinner{place-self:center;border-color:#fff3;border-top-color:#fff}.theater .empty{align-self:center;color:#c9ccd1}.theater .empty h3{color:#fff}.theater-top{position:absolute;z-index:5;inset:0 0 auto;display:flex;align-items:center;gap:10px;padding:18px 22px 46px;background:linear-gradient(rgba(0,0,0,.7),transparent);pointer-events:none;transition:opacity .25s}.theater-top .btn{pointer-events:auto;color:#fff;width:42px;height:42px;border-radius:50%}.theater-top .btn:hover{background:#ffffff24}.theater-top .btn .i{width:24px;height:24px}.theater-top span{font-size:18px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.theater.idle{cursor:none}.theater.idle .theater-top{opacity:0}.theater.idle .theater-top .btn{pointer-events:none}.selbar{position:fixed;left:50%;bottom:22px;transform:translate(-50%);z-index:50;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 16px;border:1px solid var(--border);border-radius:14px;background:var(--surface);box-shadow:var(--shadow-lg);animation:pop .2s var(--ease)}.selbar #sel-count{font-weight:600;font-size:13.5px}@keyframes pop{0%{opacity:0;transform:translate(-50%,8px)}}#toasts{position:fixed;right:20px;bottom:20px;z-index:60;display:flex;flex-direction:column;gap:8px}.toast{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:var(--text);color:var(--bg);font-weight:500;box-shadow:var(--shadow-lg);animation:toast-in .25s var(--ease)}.toast.ok .i{color:#22c55e}.toast.error .i{color:#ef4444}.toast.out{opacity:0;transform:translateY(6px);transition:.25s}@keyframes toast-in{0%{opacity:0;transform:translateY(8px)}}.quota{margin:0 0 20px;font-size:12.5px;color:var(--muted)}.quota-bar{height:6px;margin-top:6px;border-radius:6px;background:var(--surface-2);overflow:hidden}.quota-bar span{display:block;height:100%;background:var(--accent);border-radius:inherit;transition:width .5s var(--ease)}.quota.warn .quota-bar span{background:#ef4444}.footer{font-size:12.5px;color:var(--muted)}body.fixed-footer .footer{position:sticky;bottom:0;background:var(--topbar);backdrop-filter:blur(14px)}.footer-inner{display:flex;justify-content:space-between;gap:12px;padding-top:18px;padding-bottom:18px;flex-wrap:wrap}.footer a:hover{color:var(--text)}.debug{position:fixed;left:16px;bottom:16px;z-index:55;max-width:min(640px,calc(100vw - 32px));background:#0d1117;color:#c9d1d9;border:1px solid #30363d;border-radius:12px;font:12px var(--mono);box-shadow:var(--shadow-lg)}.debug summary{display:flex;align-items:center;gap:8px;padding:8px 12px;cursor:pointer;list-style:none}.debug .badge{background:#1f6feb;color:#fff;border-radius:10px;padding:0 7px}#dbg-log{max-height:280px;overflow:auto;padding:0 12px 10px}.dbg{padding:3px 0;border-top:1px solid #21262d;word-break:break-all}.dbg time{color:#6e7681;margin-right:8px}.dbg.err{color:#ff7b72}.dbg.ok{color:#7ee787}body.auth{display:grid;place-items:center;padding:24px}.auth-card{width:100%;max-width:380px;padding:32px 28px;background:var(--surface);border:1px solid var(--border);border-radius:18px;display:flex;flex-direction:column;gap:16px}.auth-card.center{text-align:center;align-items:center}.auth-card h1{font-size:20px}.auth-card.setup{max-width:480px}.auth-card.setup ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}.auth-card.setup ul span{display:block;font-size:13px}.auth-card.setup code{font-weight:600}.auth-card.setup ol{margin:0;padding-left:20px;font-size:14px;line-height:1.7}.auth-card p{margin:0}.auth-brand{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}.auth-brand .brand-mark{width:44px;height:44px;border-radius:13px}.auth-brand .brand-mark:after{inset:12px 10px}.auth-brand p{color:var(--muted)}.stack{display:flex;flex-direction:column;gap:12px}.field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:500}.divider{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12px}.divider:before,.divider:after{content:\\\"\\\";flex:1;height:1px;background:var(--border)}@media(max-width:860px){.film-main{grid-template-columns:minmax(0,1fr);gap:24px;padding-top:8px}.film-poster{max-width:560px}.list-head,.row{grid-template-columns:22px minmax(0,1fr) 80px 72px}.col-date{display:none}.row-acts{opacity:1}.row-acts .act:not([data-act]){display:none}.drive-btn .drive-name,.search kbd{display:none}}@media(max-width:600px){.container,.topbar-inner{padding-left:16px;padding-right:16px}.row,.list-head{padding:0 4px}.brand-name{display:none}.list-head,.row{grid-template-columns:22px minmax(0,1fr) 40px;gap:8px}.list-head .col-size,.row .col-size{display:none}.toolbar .filter{max-width:none;flex-basis:100%}.toolbar-right{width:100%;justify-content:space-between}.count{display:none}.listing.grid #items{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.tile-acts{opacity:1}.viewer-head{padding:14px}.viewer-actions{width:100%}.viewer-actions .btn-primary{flex:1}.audio{flex-direction:column;text-align:center}.film-actions .play{flex:1 0 100%}.film-row{grid-auto-columns:176px;gap:14px}.pdf{height:70vh}}@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01ms!important;transition-duration:.01ms!important}}\\n\"}; // embedded UI, built 2026-12-30\nconst dev_mode = env('GDI_ENV', environment) !== 'production';\n\nconst FOLDER_MIME = 'application/vnd.google-apps.folder';\nconst DRIVE_API = 'https://www.googleapis.com/drive/v3';\nconst BATCH_API = 'https://www.googleapis.com/batch/drive/v3';\nconst LOCK_TTL = 60 * 1000; // how long a folder's .password check is remembered\nconst NODE_TTL = 5 * 60 * 1000; // how long a folder's place in the tree is remembered\nconst TOKEN_URL = 'https://oauth2.googleapis.com/token';\nconst LIST_FIELDS = 'nextPageToken, files(id, name, mimeType, size, modifiedTime, driveId, fileExtension, hasThumbnail)';\nconst SEARCH_FIELDS = LIST_FIELDS.replace('driveId', 'driveId, parents');\nconst NODE_FIELDS = 'id, name, mimeType, driveId, parents';\nconst ITEM_FIELDS = 'id, name, mimeType, size, modifiedTime, createdTime, driveId, fileExtension, parents, hasThumbnail';\nconst HIDDEN_MIME = ['application/vnd.google-apps.shortcut', 'application/vnd.google-apps.form', 'application/vnd.google-apps.site'];\nconst PASSWORD_FILE = '.password';\nconst isPasswordFile = f => String(f?.name).trim().toLowerCase() === PASSWORD_FILE;\nconst PREVIEW_MAX = 2 * 1024 * 1024; // largest text file the UI previews; keep in step with previewText() in app.js\nconst HIDDEN_Q = HIDDEN_MIME.map(m => `mimeType != '${m}'`).join(' and ') + ` and name != '.password'`;\n\nconst GDOC_EXPORT_FORMATS = {\n  'application/vnd.google-apps.document': [\n    { label: 'PDF', mime: 'application/pdf', ext: 'pdf' },\n    { label: 'DOCX', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: 'docx' },\n    { label: 'TXT', mime: 'text/plain', ext: 'txt' }],\n  'application/vnd.google-apps.spreadsheet': [\n    { label: 'PDF', mime: 'application/pdf', ext: 'pdf' },\n    { label: 'XLSX', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx' },\n    { label: 'CSV', mime: 'text/csv', ext: 'csv' }],\n  'application/vnd.google-apps.presentation': [\n    { label: 'PDF', mime: 'application/pdf', ext: 'pdf' },\n    { label: 'PPTX', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ext: 'pptx' }],\n  'application/vnd.google-apps.drawing': [\n    { label: 'PNG', mime: 'image/png', ext: 'png' },\n    { label: 'PDF', mime: 'application/pdf', ext: 'pdf' }],\n};\n\n// ---------------------------------------------------------------------------\n// Small helpers\n// ---------------------------------------------------------------------------\nconst enc = new TextEncoder();\nconst dec = new TextDecoder();\n// KV / D1 bindings, with a clear error in the logs when one is needed but not set up.\nfunction binding(name, type) {\n  if (!bindings[name]) throw new Error(`This config needs a ${type} binding named \"${name}\". Add it in the Worker's settings or wrangler.toml.`);\n  return bindings[name];\n}\nconst usersKV = () => binding('ENV', 'KV');\nconst usersDB = () => binding('DB', 'D1');\nconst sleep = ms => new Promise(r => setTimeout(r, ms));\nconst qEsc = s => String(s).replace(/\\\\/g, '\\\\\\\\').replace(/'/g, \"\\\\'\");\nconst escHtml = s => String(s ?? '').replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c]));\nconst safeJSON = o => JSON.stringify(o).replace(/</g, '\\\\u003c').replace(/\\u2028/g, '\\\\u2028').replace(/\\u2029/g, '\\\\u2029');\nconst query = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');\n\nfunction b64url(bytes) {\n  let s = '';\n  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);\n  return btoa(s).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');\n}\nfunction unb64url(str) {\n  const s = String(str).replace(/-/g, '+').replace(/_/g, '/');\n  const bin = atob(s + '==='.slice((s.length + 3) % 4));\n  const out = new Uint8Array(bin.length);\n  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);\n  return out;\n}\nconst hexToBytes = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));\nconst bytesToHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');\n\nfunction json(data, status = 200, extra = {}) {\n  return new Response(JSON.stringify(data), {\n    status,\n    headers: { 'Content-Type': 'application/json;charset=UTF-8', 'Access-Control-Allow-Origin': authConfig.cors_domain, ...extra },\n  });\n}\nfunction htmlResponse(body, status = 200, extra = {}) {\n  return new Response(body, { status, headers: { 'Content-Type': 'text/html;charset=UTF-8', ...extra } });\n}\nfunction redirect(location, extra = {}) {\n  return new Response(null, { status: 302, headers: { Location: location, ...extra } });\n}\nfunction getCookie(request, name) {\n  const m = (request.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\\\s*)' + name + '=([^;]*)'));\n  return m ? m[1] : null;\n}\nconst clearSession = 'session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';\n\nasync function fetchRetry(url, init, tries = 3) {\n  let res;\n  for (let i = 0; i < tries; i++) {\n    res = await fetch(url, init);\n    if (res.ok || (res.status < 500 && res.status !== 429)) return res;\n    await sleep(500 * (i + 1));\n  }\n  return res;\n}\n\n// ---------------------------------------------------------------------------\n// Crypto: AES-CBC + HMAC-SHA256 (encrypt-then-MAC). Every token we hand out is\n// authenticated, so tampered or forged values are rejected before decryption.\n// ---------------------------------------------------------------------------\nlet _keys;\nfunction keys() {\n  if (!_keys) _keys = (async () => {\n    const material = async (hex, label) => {\n      if (/^[0-9a-f]{64}$/i.test(hex)) return hexToBytes(hex);\n      if (hex) return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(hex)));\n      // Derive a stable key from the Drive credentials when none is configured.\n      // Uses every configured credential, so all isolates agree even when each picked a different service account.\n      const accounts = serviceaccounts.length ? serviceaccounts : authConfig.service_account_json || '';\n      const perDrive = authConfig.roots.flatMap(r => [r.client_secret, r.refresh_token, r.service_account_json && JSON.stringify(r.service_account_json)]).filter(Boolean);\n      if (!authConfig.client_secret && !authConfig.refresh_token && !accounts && !perDrive.length) {\n        throw new Error('Encryption keys are missing. Set crypto_base_key and hmac_base_key (npm run keys).');\n      }\n      const seed = [label, authConfig.client_secret, authConfig.refresh_token, JSON.stringify(accounts), ...perDrive].join('|');\n      return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(seed)));\n    };\n    const aesRaw = await material(crypto_base_key, 'gdi-aes');\n    const macRaw = await material(hmac_base_key, 'gdi-mac');\n    return {\n      aes: await crypto.subtle.importKey('raw', aesRaw, 'AES-CBC', false, ['encrypt', 'decrypt']),\n      mac: await crypto.subtle.importKey('raw', macRaw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']),\n    };\n  })();\n  return _keys;\n}\n\nasync function seal(text) {\n  const k = await keys();\n  const iv = crypto.getRandomValues(new Uint8Array(16));\n  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, k.aes, enc.encode(text)));\n  const body = new Uint8Array(16 + ct.length);\n  body.set(iv); body.set(ct, 16);\n  const tag = new Uint8Array(await crypto.subtle.sign('HMAC', k.mac, body)).slice(0, 16);\n  const out = new Uint8Array(body.length + 16);\n  out.set(body); out.set(tag, body.length);\n  return b64url(out);\n}\n\nasync function unseal(token) {\n  if (!token || typeof token !== 'string' || token.length > 4096) throw new Error('bad token');\n  const k = await keys();\n  const raw = unb64url(token);\n  if (raw.length < 48) throw new Error('bad token');\n  const body = raw.slice(0, raw.length - 16);\n  const tag = raw.slice(raw.length - 16);\n  const expected = new Uint8Array(await crypto.subtle.sign('HMAC', k.mac, body)).slice(0, 16);\n  let diff = 0;\n  for (let i = 0; i < 16; i++) diff |= expected[i] ^ tag[i];\n  if (diff !== 0) throw new Error('bad token');\n  const pt = await crypto.subtle.decrypt({ name: 'AES-CBC', iv: body.slice(0, 16) }, k.aes, body.slice(16));\n  return dec.decode(pt);\n}\n\nasync function macHex(text) {\n  const k = await keys();\n  return bytesToHex(new Uint8Array(await crypto.subtle.sign('HMAC', k.mac, enc.encode(text))));\n}\nasync function safeEqual(a, b) {\n  // Compare via HMAC so timing does not depend on where the strings differ.\n  const [x, y] = await Promise.all([macHex('cmp|' + a), macHex('cmp|' + b)]);\n  return x === y;\n}\n\n// Signed download link. The token carries file id, drive, expiry, the site it was issued on and\n// (optionally) the client IP. `visitor` is { ip, host }.\nasync function generateLink(file_id, drive_order, visitor) {\n  const payload = { i: file_id, d: drive_order, e: Date.now() + 86400000 * authConfig.file_link_expiry, h: visitor.host };\n  if (authConfig.enable_ip_lock && visitor.ip) payload.p = visitor.ip;\n  return '/download.aspx?t=' + (await seal(JSON.stringify(payload)));\n}\n\n// ---------------------------------------------------------------------------\n// Sessions: cookie = sealed {u: username, e: expiry, n: nonce}\n// ---------------------------------------------------------------------------\nasync function createSession(username, user_ip) {\n  const nonce = b64url(crypto.getRandomValues(new Uint8Array(12)));\n  const exp = Date.now() + 86400000 * authConfig.login_days;\n  const token = await seal(JSON.stringify({ u: username, e: exp, n: nonce }));\n  if (authConfig.single_session) await usersKV().put(username + '_session', nonce);\n  if (authConfig.ip_changed_action && user_ip) await usersKV().put(username + '_ip', user_ip);\n  return `session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${86400 * authConfig.login_days}`;\n}\n\n// Returns { user } on success or { error } describing why the session is not valid.\nasync function readSession(request, user_ip) {\n  const token = getCookie(request, 'session');\n  if (!token) return { error: null };\n  let s;\n  try { s = JSON.parse(await unseal(token)); } catch (_) { return { error: 'Invalid session' }; }\n  if (!s || !s.u || !(s.e > Date.now())) return { error: 'Session expired' };\n  if (authConfig.single_session && (await usersKV().get(s.u + '_session')) !== s.n) return { error: 'Signed in somewhere else' };\n  if (authConfig.ip_changed_action && user_ip && (await usersKV().get(s.u + '_ip')) !== user_ip) return { error: 'IP changed, please sign in again' };\n  if (!(await findUser(s.u))) return { error: 'Account not found' };\n  return { user: s.u };\n}\n\nasync function findUser(username) {\n  if (!username) return null;\n  const db = String(authConfig.login_database).toLowerCase();\n  if (db === 'kv') {\n    // createSession() keeps \"<user>_session\" and \"<user>_ip\" in the same namespace; those are not accounts.\n    if (/_(session|ip)$/.test(username)) return null;\n    const pw = await usersKV().get(username);\n    return pw === null ? null : { username, password: pw };\n  }\n  if (db === 'd1') {\n    const row = await usersDB().prepare('SELECT username, password FROM users WHERE username = ?').bind(username).first();\n    return row || null;\n  }\n  return authConfig.users_list.find(u => u.username === username) || null;\n}\n\n// ---------------------------------------------------------------------------\n// Google OAuth access tokens (global creds + optional per-drive creds)\n// ---------------------------------------------------------------------------\nconst tokenCache = new Map();\n\nasync function accessTokenFor(creds) {\n  const key = creds.service_account ? 'sa:' + (creds.service_account_json?.client_email || '') : 'oauth:' + creds.client_id + ':' + (creds.refresh_token || '').slice(-12);\n  const hit = tokenCache.get(key);\n  if (hit && hit.expires > Date.now()) return hit.token;\n  let body;\n  if (creds.service_account && creds.service_account_json) {\n    body = { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: await serviceAccountJWT(creds.service_account_json) };\n  } else {\n    if (!creds.client_id || !creds.refresh_token) throw new Error('Drive credentials are missing. Set client_id, client_secret and refresh_token.');\n    body = { client_id: creds.client_id, client_secret: creds.client_secret, refresh_token: creds.refresh_token, grant_type: 'refresh_token' };\n  }\n  const res = await fetchRetry(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: query(body) });\n  const data = await res.json().catch(() => ({}));\n  if (!res.ok || !data.access_token) throw new Error('Could not get a Google access token: ' + (data.error_description || data.error || res.status));\n  tokenCache.set(key, { token: data.access_token, expires: Date.now() + ((data.expires_in || 3600) - 120) * 1000 });\n  return data.access_token;\n}\n\nasync function serviceAccountJWT(sa) {\n  const iat = Math.floor(Date.now() / 1000);\n  const part = o => b64url(enc.encode(JSON.stringify(o)));\n  const unsigned = part({ alg: 'RS256', typ: 'JWT' }) + '.' + part({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/drive', aud: TOKEN_URL, exp: iat + 3600, iat });\n  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\\s+/g, '');\n  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));\n  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);\n  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(unsigned)));\n  return unsigned + '.' + b64url(sig);\n}\n\n// ---------------------------------------------------------------------------\n// Drive wrapper: one instance per configured root\n// ---------------------------------------------------------------------------\nclass GoogleDrive {\n  constructor(order) {\n    this.order = order;\n    this.root = authConfig.roots[order];\n    this.paths = new Map([['/', this.root.id]]);\n    this.files = new Map();\n    this.nodes = new Map(); // folder id -> { node, t }, used to walk up to a root\n    this.locks = new Map(); // folder id -> { file, t }, file is the id of its .password or null\n    const r = this.root;\n    this.creds = (r.client_id && r.client_secret && r.refresh_token) || (r.service_account && r.service_account_json) ? r : authConfig;\n  }\n\n  get isSharedDrive() { return this.root.type === 'shared_drive'; }\n\n  async headers(extra = {}) {\n    return { Authorization: 'Bearer ' + (await accessTokenFor(this.creds)), ...extra };\n  }\n\n  async api(path, params = {}, init = {}) {\n    const url = DRIVE_API + path + (Object.keys(params).length ? '?' + query(params) : '');\n    const res = await fetchRetry(url, { ...init, headers: await this.headers(init.headers) });\n    return res;\n  }\n\n  // For access checks: an API error must stop the request, never read as \"nothing there\".\n  async apiStrict(path, params) {\n    const res = await this.api(path, params);\n    if (!res.ok) throw new Error('Google Drive error ' + res.status);\n    return res.json();\n  }\n\n  async apiJSON(path, params) {\n    const res = await this.api(path, params);\n    if (!res.ok) return null;\n    return res.json();\n  }\n\n  findItemById(id) {\n    return this.apiJSON('/files/' + encodeURIComponent(id), { fields: ITEM_FIELDS, supportsAllDrives: true });\n  }\n\n  // The configured root's id, with the \"root\" alias resolved to the real My Drive id.\n  async rootId() {\n    if (this.root.id !== 'root') return this.root.id;\n    if (!this._realRoot) this._realRoot = (await this.apiStrict('/files/root', { fields: 'id' })).id;\n    return this._realRoot;\n  }\n\n  async findPathId(path) {\n    return (await this.folderIds(path))?.pop() || null;\n  }\n\n  // Resolve \"/a/b/\" to its folder ids [root, a, b], caching each level. Null when it does not exist.\n  async folderIds(path) {\n    let cur = '/';\n    let id = this.paths.get('/');\n    const ids = [id];\n    for (const name of path.replace(/^\\/+|\\/+$/g, '').split('/').filter(Boolean)) {\n      cur += name + '/';\n      if (!this.paths.has(cur)) {\n        const r = await this.apiStrict('/files', {\n          q: `'${qEsc(id)}' in parents and mimeType = '${FOLDER_MIME}' and name = '${qEsc(decodeURIComponent(name))}' and trashed = false`,\n          fields: 'files(id)', includeItemsFromAllDrives: true, supportsAllDrives: true, pageSize: 1,\n        });\n        const found = r?.files?.[0]?.id || null;\n        if (!found) return null; // do not cache misses: the folder may be created later\n        this.paths.set(cur, found);\n      }\n      id = this.paths.get(cur);\n      ids.push(id);\n    }\n    return ids;\n  }\n\n  async getFile(path) {\n    if (this.files.has(path)) return this.files.get(path);\n    const parts = path.split('/');\n    const name = decodeURIComponent(parts.pop());\n    const parent = await this.findPathId(parts.join('/') + '/');\n    if (!parent) return null;\n    const r = await this.apiJSON('/files', {\n      q: `'${qEsc(parent)}' in parents and name = '${qEsc(name)}' and trashed = false and mimeType != 'application/vnd.google-apps.shortcut'`,\n      fields: 'files(id, name, mimeType, size, createdTime, modifiedTime, driveId, fileExtension, hasThumbnail)',\n      includeItemsFromAllDrives: true, supportsAllDrives: true, pageSize: 1,\n    });\n    const file = r?.files?.[0] || null;\n    if (isPasswordFile(file)) return null;\n    if (file) this.files.set(path, file);\n    return file;\n  }\n\n  async listFolder(parent, page_token = null, page_index = 0) {\n    const empty = { nextPageToken: null, curPageIndex: page_index, data: { files: [] } };\n    if (!parent) return empty;\n    const r = await this.apiJSON('/files', {\n      q: `'${qEsc(parent)}' in parents and trashed = false and ${HIDDEN_Q}`,\n      orderBy: 'folder, name', fields: LIST_FIELDS, pageSize: authConfig.files_list_page_size,\n      pageToken: page_token || undefined, includeItemsFromAllDrives: true, supportsAllDrives: true,\n    });\n    if (!r) return empty;\n    return { nextPageToken: r.nextPageToken || null, curPageIndex: page_index, data: { files: r.files || [] } };\n  }\n\n  async listPath(path, page_token, page_index) {\n    return this.listFolder(await this.findPathId(path), page_token, page_index);\n  }\n\n  // Which of these folders contain a .password file? Returns Map(folder id -> password file id).\n  async lockFiles(ids) {\n    const old = Date.now() - LOCK_TTL;\n    const missing = [...new Set(ids)].filter(id => !(this.locks.get(id)?.t > old));\n    for (let i = 0; i < missing.length; i += 40) {\n      const chunk = missing.slice(i, i + 40);\n      const found = new Map();\n      let pageToken;\n      do {\n        const r = await this.apiStrict('/files', {\n          q: `name = '${PASSWORD_FILE}' and trashed = false and (${chunk.map(id => `'${qEsc(id)}' in parents`).join(' or ')})`,\n          fields: 'nextPageToken, files(id, parents)', pageSize: 100, pageToken, includeItemsFromAllDrives: true, supportsAllDrives: true,\n        });\n        for (const f of r.files || []) for (const p of f.parents || []) found.set(p, f.id);\n        pageToken = r.nextPageToken;\n      } while (pageToken);\n      for (const id of chunk) this.locks.set(id, { file: found.get(id) || null, t: Date.now() });\n    }\n    return new Map(ids.filter(id => this.locks.get(id).file).map(id => [id, this.locks.get(id).file]));\n  }\n\n  // Checks a folder chain [root, ..., folder] against the supplied password. The nearest\n  // .password file applies to everything below it. Returns the index of the locked folder, or -1.\n  async lockedAt(ids, password) {\n    if (!authConfig.enable_password_file_verify) return -1;\n    if (ids[0] === 'root') ids = [await this.rootId(), ...ids.slice(1)];\n    const files = await this.lockFiles(ids);\n    for (let i = ids.length - 1; i >= 0; i--) {\n      if (!files.has(ids[i])) continue;\n      const res = await this.api('/files/' + files.get(ids[i]), { alt: 'media', supportsAllDrives: true });\n      if (!res.ok) throw new Error('Could not read a folder password (' + res.status + ')');\n      const pw = (await res.text()).trim();\n      if (pw) return (await safeEqual(pw, String(password || ''))) ? -1 : i;\n    }\n    return -1;\n  }\n\n  // Load folders by id into this.nodes: one batch request per 100 folders, so checking a whole\n  // page of search results stays well inside the Workers subrequest limit.\n  async loadNodes(ids) {\n    const old = Date.now() - NODE_TTL;\n    const missing = [...new Set(ids)].filter(id => !(this.nodes.get(id)?.t > old));\n    const params = query({ fields: NODE_FIELDS, supportsAllDrives: true });\n    for (let i = 0; i < missing.length; i += 100) {\n      const chunk = missing.slice(i, i + 100);\n      const body = chunk.map(id => `--gdi\\r\\nContent-Type: application/http\\r\\n\\r\\nGET /drive/v3/files/${encodeURIComponent(id)}?${params}\\r\\n\\r\\n`).join('') + '--gdi--\\r\\n';\n      const res = await fetchRetry(BATCH_API, { method: 'POST', headers: await this.headers({ 'Content-Type': 'multipart/mixed; boundary=gdi' }), body });\n      if (!res.ok) throw new Error('Google Drive error ' + res.status);\n      const boundary = (res.headers.get('Content-Type') || '').match(/boundary=\"?([^\";]+)/)?.[1];\n      if (!boundary) throw new Error('Unexpected Google Drive batch response');\n      for (const part of (await res.text()).split('--' + boundary)) {\n        if (!/^HTTP\\/[\\d.]+ 200/m.test(part)) continue; // unreadable folders stay unknown, so nothing below them is shown\n        const node = JSON.parse(part.slice(part.indexOf('{'), part.lastIndexOf('}') + 1));\n        this.nodes.set(node.id, { node, t: Date.now() });\n      }\n    }\n  }\n\n  // Place files in the configured roots by walking up their parents. For each item returns\n  // { order, ids, names } (folder ids from the root down, names below the root), or null when\n  // the item is not inside any root and so must not be shown.\n  async locate(items, ownRootOnly = false) {\n    const roots = new Map();\n    for (const gd of ownRootOnly ? [this] : [this, ...drives().filter(d => d !== this)]) {\n      try {\n        const id = await gd.rootId();\n        if (!roots.has(id)) roots.set(id, gd.order);\n      } catch (_) { /* a drive we can't reach has nothing to show */ }\n    }\n    let level = items;\n    for (let depth = 0; depth < 64 && level.length; depth++) {\n      const ids = [...new Set(level.filter(f => !roots.has(f.id)).map(f => f.parents?.[0]).filter(p => p && !roots.has(p)))];\n      await this.loadNodes(ids);\n      level = ids.map(id => this.nodes.get(id)?.node).filter(Boolean);\n    }\n    return items.map(item => {\n      const chain = [];\n      let cur = item;\n      for (let depth = 0; depth < 64 && cur; depth++) {\n        const root = roots.has(cur.id) ? cur.id : cur.parents?.[0];\n        if (root !== cur.id) chain.unshift(cur);\n        if (roots.has(root)) {\n          return { order: roots.get(root), ids: [root, ...chain.filter(f => f.mimeType === FOLDER_MIME).map(f => f.id)], names: chain.map(f => f.name) };\n        }\n        cur = this.nodes.get(root)?.node;\n      }\n      return null;\n    });\n  }\n\n  // Keep only the search results a visitor may see, and tag each with the drive it is in.\n  async visible(files) {\n    const places = await this.locate(files, !authConfig.search_all_drives);\n    const locked = authConfig.enable_password_file_verify ? await this.lockFiles(places.flatMap(p => p?.ids || [])) : new Map();\n    return files.map((file, i) => ({ file, place: places[i] })).filter(({ place }) => place && !place.ids.some(id => locked.has(id)));\n  }\n\n  async search(keyword, page_token = null, page_index = 0) {\n    const words = String(keyword || '').replace(/(!=)|['\"=<>/\\\\:]/g, '').replace(/[,，|(){}]/g, ' ').trim().split(/\\s+/).filter(Boolean);\n    if (!words.length) return { nextPageToken: null, curPageIndex: page_index, data: { files: [] } };\n    const params = { includeItemsFromAllDrives: true, supportsAllDrives: true };\n    if (authConfig.search_all_drives) params.corpora = 'allDrives';\n    else if (this.isSharedDrive) { params.corpora = 'drive'; params.driveId = this.root.id; }\n    else { params.corpora = 'user'; delete params.includeItemsFromAllDrives; }\n    Object.assign(params, {\n      q: `trashed = false and ${HIDDEN_Q} and (${words.map(w => `name contains '${w}'`).join(' and ')})`,\n      fields: SEARCH_FIELDS, pageSize: authConfig.search_result_list_page_size, orderBy: 'folder, name',\n      pageToken: page_token || undefined,\n    });\n    const r = await this.apiJSON('/files', params);\n    return { nextPageToken: r?.nextPageToken || null, curPageIndex: page_index, data: { files: r?.files || [] } };\n  }\n\n  // Returns [path, driveOrder] for an item inside a configured root, or null.\n  async findPathById(id) {\n    const item = await this.findItemById(id);\n    if (!item || isPasswordFile(item)) return null;\n    const [place] = await this.locate([item]);\n    if (!place) return null;\n    const path = '/' + place.names.map(encodeURIComponent).join('/');\n    return [place.names.length && item.mimeType === FOLDER_MIME ? path + '/' : path, place.order];\n  }\n}\n\nlet gds = null;\nfunction drives() {\n  if (!gds) gds = authConfig.roots.map((_, i) => new GoogleDrive(i));\n  return gds;\n}\n\n// ---------------------------------------------------------------------------\n// Turn raw Drive file objects into client-safe ones (ids sealed, links signed)\n// ---------------------------------------------------------------------------\nasync function publicFile(file, gd, visitor, extra = {}) {\n  // eslint-disable-next-line no-unused-vars -- driveId and parents are left out on purpose\n  const { id, driveId, parents, ...rest } = file;\n  const out = { ...rest, id: await seal(id + '|' + gd.order), ...extra };\n  if (file.mimeType !== FOLDER_MIME) out.link = await generateLink(id, gd.order, visitor);\n  return out;\n}\n\nasync function openId(token) {\n  const [id, order] = (await unseal(token)).split('|');\n  return { id, order: Number(order) || 0 };\n}\n\n// ---------------------------------------------------------------------------\n// HTML\n// ---------------------------------------------------------------------------\nconst DEFAULT_FAVICON = \"data:image/svg+xml,\" + encodeURIComponent('<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\"><rect width=\"32\" height=\"32\" rx=\"8\" fill=\"#2e90d1\"/><path d=\"M8 11.5A2.5 2.5 0 0 1 10.5 9h4l2 2.5h5A2.5 2.5 0 0 1 24 14v6.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 8 20.5z\" fill=\"#fff\"/></svg>');\n\nfunction assetUrl(kind) {\n  return `/__gdi/${GDI_ASSETS ? GDI_ASSETS.hash : 'dev'}/app.${kind}`;\n}\n\nfunction themeBoot() {\n  return `<script>(function(){try{var u=localStorage.getItem('gdi-theme'),t=(u==='dark'||u==='light')?u:String(${safeJSON(uiConfig.theme || 'auto')}).toLowerCase();if(['dark','darkly','cyborg','slate','solar','superhero','vapor','quartz'].indexOf(t)>=0)t='dark';else if(t!=='auto')t='light';if(t==='auto')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;document.documentElement.style.setProperty('--accent',${safeJSON(uiConfig.accent_color || '#2e90d1')});}catch(e){}})();</script>`;\n}\n\nfunction head(title) {\n  return `<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<meta name=\"robots\" content=\"noindex,nofollow\"><meta name=\"generator\" content=\"Google Drive Index ${GDI_VERSION} (${GDI_BUILD})\"><meta name=\"color-scheme\" content=\"dark light\">\n<title>${escHtml(title)}</title><link rel=\"icon\" href=\"${escHtml(uiConfig.favicon || DEFAULT_FAVICON)}\">\n${themeBoot()}<link rel=\"stylesheet\" href=\"${assetUrl('css')}\">`;\n}\n\nfunction shell(model = {}, extra = {}) {\n  // Date at startup is frozen at 1970 in Workers, so resolve the year per request.\n  const year = Number(uiConfig.copyright_year) > 1970 ? uiConfig.copyright_year : new Date().getFullYear();\n  const boot = {\n    ui: { ...uiConfig, copyright_year: year }, player: player_config, version: GDI_VERSION, build: GDI_BUILD, siteName: authConfig.siteName,\n    drives: authConfig.roots.map(r => r.name), login: !!authConfig.enable_login, model, ...extra,\n  };\n  return `${head(authConfig.siteName)}\n<script>window.__GDI=${safeJSON(boot)};</script>\n<script defer src=\"${assetUrl('js')}\"></script></head>\n<body><div id=\"app\"></div><noscript>This site needs JavaScript.</noscript></body></html>`;\n}\n\nfunction loginPage(error = '') {\n  const google = authConfig.enable_social_login && authConfig.google_client_id_for_login;\n  return `${head('Sign in · ' + authConfig.siteName)}</head><body class=\"auth\">\n<main class=\"auth-card\">\n  <div class=\"auth-brand\"><span class=\"brand-mark\"></span><h1>${escHtml(authConfig.siteName)}</h1><p>Sign in to continue</p></div>\n  <div id=\"err\" class=\"alert alert-error\"${error ? '' : ' hidden'}>${escHtml(error)}</div>\n  <form id=\"f\" class=\"stack\">\n    <label class=\"field\"><span>Username</span><input name=\"username\" autocomplete=\"username\" required autofocus></label>\n    <label class=\"field\"><span>Password</span><input name=\"password\" type=\"password\" autocomplete=\"current-password\" required></label>\n    <button class=\"btn btn-primary btn-block\" id=\"b\">Sign in</button>\n  </form>\n  ${google ? `<div class=\"divider\"><span>or</span></div><a class=\"btn btn-block\" href=\"/google_login\">Continue with Google</a>` : ''}\n</main>\n<script>\nvar q=new URLSearchParams(location.search).get('error'),e=document.getElementById('err');if(q){e.textContent=q;e.hidden=false}\ndocument.getElementById('f').onsubmit=function(ev){ev.preventDefault();var b=document.getElementById('b');b.disabled=true;b.textContent='Signing in…';\nfetch('/login',{method:'POST',body:new URLSearchParams(new FormData(this))}).then(function(r){return r.json()}).then(function(d){\nif(d.ok){location.href=d.redirect||'/';return}e.textContent=d.message||'Sign in failed';e.hidden=false;b.disabled=false;b.textContent='Sign in'})\n.catch(function(){e.textContent='Network error';e.hidden=false;b.disabled=false;b.textContent='Sign in'})};\n</script></body></html>`;\n}\n\nfunction messagePage(title, message, status = 200, action = '') {\n  return htmlResponse(`${head(title)}</head><body class=\"auth\"><main class=\"auth-card center\">\n<h1>${escHtml(title)}</h1><p class=\"muted\">${escHtml(message)}</p>${action}</main></body></html>`, status);\n}\n\n// ---------------------------------------------------------------------------\n// First-time setup\n// ---------------------------------------------------------------------------\n// Settings that still have to be filled in before the site can work, as [name, what to enter].\nfunction missingSettings() {\n  const own = r => r.service_account || r.refresh_token;\n  const missing = [];\n  if (!authConfig.service_account && !authConfig.roots.every(own)) {\n    if (!authConfig.client_id) missing.push(['CLIENT_ID', 'Your Google OAuth client ID']);\n    if (!authConfig.client_secret) missing.push(['CLIENT_SECRET', 'Your Google OAuth client secret']);\n    if (!authConfig.refresh_token) missing.push(['REFRESH_TOKEN', 'The refresh token for that client']);\n  }\n  if (authConfig.enable_login && authConfig.login_database === 'Local' && authConfig.users_list.some(u => u.password === 'change-me')) {\n    missing.push(['ADMIN_PASSWORD', 'A password for the user \"admin\"']);\n  }\n  return missing;\n}\n\nfunction setupPage(missing) {\n  return htmlResponse(`${head('Finish setup')}</head><body class=\"auth\"><main class=\"auth-card setup\">\n<h1>Almost there</h1>\n<p class=\"muted\">The site is deployed. Add these settings to connect it to Google Drive:</p>\n<ul>${missing.map(([name, what]) => `<li><code>${name}</code><span class=\"muted\">${escHtml(what)}</span></li>`).join('')}</ul>\n${authConfig.roots.some(r => r.id === 'root') ? '<p class=\"muted\">The site will list all of My Drive. To share only one folder, also set <code>DRIVE_ID</code> to its ID.</p>' : ''}\n<ol class=\"muted\">\n<li>Open your Worker in the Cloudflare dashboard.</li>\n<li>Go to <b>Settings</b>, then <b>Variables and Secrets</b>.</li>\n<li>Edit each one above, or add it as a secret if it isn't there, and select <b>Deploy</b>.</li>\n<li>Reload this page.</li>\n</ol>\n<a class=\"btn btn-primary btn-block\" href=\"https://dash.cloudflare.com/?to=/:account/workers-and-pages\" target=\"_blank\" rel=\"noopener\">Open Cloudflare dashboard</a>\n<a class=\"btn btn-block\" href=\"https://github.com/Humanpredator/Google-Drive-Index#get-the-google-values\" target=\"_blank\" rel=\"noopener\">Where do I get these values?</a>\n</main></body></html>`, 503, { 'Cache-Control': 'no-store' });\n}\n\n// ---------------------------------------------------------------------------\n// Downloads\n// ---------------------------------------------------------------------------\n// CORS headers for a download. With separate download domains, players on the site that issued\n// the link (`site`) must be able to read the file; anyone else only when enable_cors_file_down is on.\nfunction downloadCors(request, site) {\n  let allow = authConfig.enable_cors_file_down ? '*' : '';\n  const origin = request.headers.get('Origin');\n  try { if (!allow && site && new URL(origin).hostname === site) allow = origin; } catch (_) { /* no usable Origin */ }\n  return allow ? { 'Access-Control-Allow-Origin': allow, 'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges', Vary: 'Origin' } : {};\n}\n\nasync function download(gd, id, request, inline, exportFmt, site) {\n  const dlDomains = domains_for_dl.filter(Boolean);\n  // With separate download domains this site only serves small previews (text, README.md, subtitles),\n  // which the page has to read from its own origin.\n  const elsewhere = uiConfig.second_domain_for_dl === true && dlDomains.length && !dlDomains.some(d => request.url.startsWith(d));\n  const disabled = () => messagePage('Downloads disabled', 'Downloads are served from another domain. Use the download button on the file page.', 403);\n  if (elsewhere && new URL(request.url).searchParams.get('preview') !== '1') return disabled();\n  const file = await gd.findItemById(id);\n  if (!file || isPasswordFile(file)) return messagePage('Not found', 'This file does not exist or is no longer shared.', 404);\n  if (elsewhere && !(file.size && Number(file.size) <= PREVIEW_MAX)) return disabled();\n  const cors = downloadCors(request, site);\n  const disposition = name => (inline ? 'inline' : 'attachment') + `; filename*=UTF-8''${encodeURIComponent(name)}`;\n\n  const formats = GDOC_EXPORT_FORMATS[file.mimeType];\n  if (formats) {\n    const fmt = formats.find(f => f.ext === exportFmt) || formats[0];\n    const res = await gd.api(`/files/${id}/export`, { mimeType: fmt.mime });\n    if (!res.ok) return new Response(await res.text(), { status: res.status });\n    return new Response(res.body, { headers: { 'Content-Type': fmt.mime, 'Content-Disposition': disposition(`${file.name}.${fmt.ext}`), ...cors } });\n  }\n\n  const range = request.headers.get('Range');\n  const res = await gd.api(`/files/${id}`, { alt: 'media', supportsAllDrives: true }, { headers: range ? { Range: range } : {} });\n  if (!res.ok) {\n    if (res.status === 404) return messagePage('Not found', 'This file does not exist or is no longer shared.', 404);\n    if (res.status === 403) return messagePage('Download limit reached', 'Google is limiting downloads of this file right now. Try again later.', 403);\n    return new Response(await res.text(), { status: res.status });\n  }\n  const headers = new Headers(res.headers);\n  headers.set('Content-Disposition', disposition(file.name));\n  headers.set('Accept-Ranges', 'bytes');\n  headers.delete('Set-Cookie');\n  headers.delete('Access-Control-Allow-Origin');\n  for (const [k, v] of Object.entries(cors)) headers.set(k, v);\n  return new Response(res.body, { status: res.status, headers });\n}\n\nasync function thumbnail(gd, id, request, size) {\n  const cache = caches.default;\n  const cacheKey = new Request(new URL(request.url).origin + '/__thumb/' + size + '/' + gd.order + '/' + id);\n  const hit = await cache.match(cacheKey);\n  if (hit) return hit;\n  const meta = await gd.apiJSON('/files/' + id, { fields: 'thumbnailLink', supportsAllDrives: true });\n  if (!meta?.thumbnailLink) return new Response(null, { status: 404 });\n  const img = await fetch(meta.thumbnailLink.replace(/=s\\d+$/, '=s' + size), { headers: await gd.headers() });\n  if (!img.ok) return new Response(null, { status: 404 });\n  const out = new Response(img.body, { headers: { 'Content-Type': img.headers.get('Content-Type') || 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });\n  await cache.put(cacheKey, out.clone()).catch(() => {});\n  return out;\n}\n\n// ---------------------------------------------------------------------------\n// Request handling\n// ---------------------------------------------------------------------------\nconst passwordNeeded = lock => json({ error: { code: 401, message: 'Password required', lock } });\n\n// Was this request made from one of our own pages? `host` is the site a signed link was issued\n// on, which differs from this one when downloads use a separate domain.\nfunction fromThisSite(request, url, host) {\n  if (request.headers.get('Sec-Fetch-Site') === 'same-origin') return true;\n  try {\n    const from = new URL(request.headers.get('Referer')).hostname;\n    return from === url.hostname || from === host;\n  } catch (_) {\n    return false;\n  }\n}\nconst directLinkPage = url => messagePage('Direct link', 'Open this link from the site to continue.', 401, `<a class=\"btn btn-primary\" href=\"${escHtml(url.href)}\">Continue</a>`);\n\nasync function handleRequest(request) {\n  const url = new URL(request.url);\n  const path = url.pathname;\n  const user_ip = request.headers.get('CF-Connecting-IP') || '';\n  const visitor = { ip: user_ip, host: url.hostname };\n  const method = request.method;\n\n  // Static UI assets (embedded at build time)\n  if (path.startsWith('/__gdi/')) {\n    if (!GDI_ASSETS) return new Response('UI not built. Run \"npm run build\" (wrangler dev does this for you).', { status: 500 });\n    const isJs = path.endsWith('.js');\n    return new Response(isJs ? GDI_ASSETS.js : GDI_ASSETS.css, {\n      headers: { 'Content-Type': isJs ? 'application/javascript;charset=UTF-8' : 'text/css;charset=UTF-8', 'Cache-Control': 'public, max-age=31536000, immutable' },\n    });\n  }\n  // Older versions registered a service worker; replace it with one that removes itself.\n  if (path === '/sw.js') {\n    return new Response(\"self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister().then(()=>self.clients.matchAll()).then(c=>c.forEach(x=>x.navigate(x.url)))));\", { headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' } });\n  }\n  if (path === '/favicon.ico') return redirect(uiConfig.favicon || DEFAULT_FAVICON);\n\n  // Region / ASN blocking\n  const region = (request.headers.get('cf-ipcountry') || '').toUpperCase();\n  if ((region && blocked_region.includes(region)) || (request.cf?.asn && blocked_asn.includes(request.cf.asn))) {\n    return messagePage('Access denied', 'This site is not available in your region.', 403);\n  }\n\n  const missing = missingSettings();\n  if (missing.length) {\n    if (method === 'POST') return json({ ok: false, error: { code: 503, message: 'This site is not set up yet.' } }, 503);\n    return setupPage(missing);\n  }\n\n  if (path === '/logout') return redirect(authConfig.enable_login ? '/login' : '/', { 'Set-Cookie': clearSession });\n\n  // ---- Authentication ----\n  if (authConfig.enable_login) {\n    if (path === '/login' && method === 'POST') {\n      const form = await request.formData();\n      const username = String(form.get('username') || '').trim();\n      const password = String(form.get('password') || '');\n      const user = await findUser(username);\n      const ok = !!user && !!user.password && (await safeEqual(String(user.password), password));\n      if (!ok) return json({ ok: false, message: 'Invalid username or password.' });\n      return json({ ok: true, redirect: '/' }, 200, { 'Set-Cookie': await createSession(username, user_ip) });\n    }\n    if (path === '/google_login' && authConfig.enable_social_login) {\n      const state = b64url(crypto.getRandomValues(new Uint8Array(16)));\n      const params = query({\n        client_id: authConfig.google_client_id_for_login, redirect_uri: (authConfig.redirect_domain || url.origin) + '/google_callback',\n        response_type: 'code', scope: 'openid email', state, prompt: 'select_account',\n      });\n      return redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params, { 'Set-Cookie': `gdi_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600` });\n    }\n    if (path === '/google_callback' && authConfig.enable_social_login) {\n      const state = url.searchParams.get('state');\n      if (!state || state !== getCookie(request, 'gdi_state')) return redirect('/login?error=' + encodeURIComponent('Sign-in expired, please try again'));\n      const res = await fetch(TOKEN_URL, {\n        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },\n        body: query({\n          code: url.searchParams.get('code') || '', client_id: authConfig.google_client_id_for_login, client_secret: authConfig.google_client_secret_for_login,\n          redirect_uri: (authConfig.redirect_domain || url.origin) + '/google_callback', grant_type: 'authorization_code',\n        }),\n      });\n      const data = await res.json().catch(() => ({}));\n      let claims = {};\n      try { claims = JSON.parse(dec.decode(unb64url(data.id_token.split('.')[1]))); } catch (_) { /* handled below */ }\n      if (!res.ok || claims.aud !== authConfig.google_client_id_for_login || !claims.email_verified || !(await findUser(claims.email))) {\n        return redirect('/login?error=' + encodeURIComponent('This Google account is not allowed'), { 'Set-Cookie': clearSession });\n      }\n      const headers = new Headers({ Location: '/' });\n      headers.append('Set-Cookie', await createSession(claims.email, user_ip));\n      headers.append('Set-Cookie', 'gdi_state=; Path=/; Max-Age=0');\n      return new Response(null, { status: 302, headers });\n    }\n    const anonymousDownload = path === '/download.aspx' && !authConfig.disable_anonymous_download;\n    if (!anonymousDownload) {\n      const s = await readSession(request, user_ip);\n      if (!s.user) {\n        if (method === 'POST') return json({ ok: false, error: { code: 401, message: s.error || 'Please sign in.' } }, 401);\n        if (path === '/login' || !s.error) return htmlResponse(loginPage(), 401, s.error ? { 'Set-Cookie': clearSession } : {});\n        return redirect('/login?error=' + encodeURIComponent(s.error), { 'Set-Cookie': clearSession });\n      }\n      if (path === '/login') return redirect('/');\n    }\n  } else if (path === '/login') {\n    return redirect('/');\n  }\n\n  const gdList = drives();\n\n  // ---- Signed downloads ----\n  if (path === '/download.aspx') {\n    let p;\n    try { p = JSON.parse(await unseal(url.searchParams.get('t'))); } catch (_) { return messagePage('Invalid link', 'This download link is not valid.', 400); }\n    if (!(p.e > Date.now())) return messagePage('Link expired', 'This download link has expired. Open the file page again to get a new one.', 410);\n    if (p.p && p.p !== user_ip) return messagePage('Link locked', 'This download link only works on the network it was created on.', 403);\n    const gd = gdList[p.d] || gdList[0];\n    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...downloadCors(request, p.h), 'Access-Control-Allow-Headers': 'Range', 'Access-Control-Max-Age': '86400' } });\n    if ((authConfig.direct_link_protection || gd.root.protect_file_link) && !fromThisSite(request, url, p.h)) return directLinkPage(url);\n    const thumb = url.searchParams.get('thumb');\n    if (thumb === '1' || thumb === '2') return thumbnail(gd, p.i, request, thumb === '2' ? 1600 : 400); // tile, or video page\n    return download(gd, p.i, request, url.searchParams.get('inline') === 'true', url.searchParams.get('fmt'), p.h);\n  }\n\n  // ---- ID lookups: /?driveid=ID and /findpath?id=ID ----\n  const lookupId = path === '/' ? url.searchParams.get('driveid') : path === '/findpath' ? url.searchParams.get('id') : null;\n  if (lookupId) {\n    const view = (url.searchParams.get('view') || 'false') === 'true';\n    for (const gd of gdList) {\n      const found = await gd.findPathById(lookupId).catch(() => null);\n      if (found) return redirect(`/${found[1]}:${found[0]}${view ? '?a=view' : ''}`);\n    }\n    return messagePage('Not found', 'No file with that ID is shared here.', 404);\n  }\n\n  if (path === '/') return htmlResponse(shell({ page: 'home' }));\n  if (path === '/fallback') return htmlResponse(shell({ page: 'fallback' }));\n\n  if (authConfig.direct_link_protection && !fromThisSite(request, url)) return directLinkPage(url);\n\n  // ---- Drive routes: /N:command and /N:/path ----\n  const m = path.match(/^\\/(\\d+):(.*)$/);\n  if (!m) return redirect('/');\n  const gd = gdList[Number(m[1])];\n  if (!gd) return redirect('/');\n  const rest = m[2];\n\n  if (!rest.startsWith('/')) {\n    const command = rest.split('/')[0];\n    if (command === 'search') {\n      if (method !== 'POST') return htmlResponse(shell({ page: 'search', q: url.searchParams.get('q') || '' }, { current: gd.order }));\n      const body = await request.json().catch(() => ({}));\n      const result = await gd.search(body.q, body.page_token, Number(body.page_index) || 0);\n      // Drive searches the whole account, so drop anything outside the configured roots or in a locked folder.\n      const found = await gd.visible(result.data.files);\n      result.data.files = await Promise.all(found.map(({ file, place }) => publicFile(file, gd, visitor, { rootIdx: place.order })));\n      return json(result);\n    }\n    if (command === 'id2path' && method === 'POST') {\n      try {\n        const body = await request.json();\n        const ref = await openId(body.id);\n        const found = await (gdList[ref.order] || gd).findPathById(ref.id);\n        return found ? json({ path: `/${found[1]}:${found[0]}` }) : json({ path: null }, 404);\n      } catch (_) {\n        return json({ path: null, message: 'Invalid ID' }, 400);\n      }\n    }\n    if (command === 'fallback' && method === 'POST') {\n      const body = await request.json().catch(() => ({}));\n      let ref;\n      try { ref = await openId(body.id); } catch (_) { return json({ error: { message: 'Invalid ID' } }, 400); }\n      const fgd = gdList[ref.order] || gd;\n      const item = await fgd.findItemById(ref.id);\n      const [place] = item && !isPasswordFile(item) ? await fgd.locate([item]) : [];\n      if (!place) return json({ error: { message: 'File not found' } }, 404);\n      if ((await fgd.lockedAt(place.ids, body.password)) >= 0) return passwordNeeded();\n      if (body.type === 'folder') {\n        const result = await fgd.listFolder(ref.id, body.page_token, Number(body.page_index) || 0);\n        result.data.files = await Promise.all(result.data.files.map(f => publicFile(f, fgd, visitor)));\n        return json(result);\n      }\n      return json(await publicFile(item, fgd, visitor));\n    }\n    if (command === 'quota' && method === 'GET') {\n      const r = await gd.apiJSON('/about', { fields: 'storageQuota' });\n      return r ? json(r) : json({ error: 'Failed to fetch quota' }, 502);\n    }\n    return redirect(`/${gd.order}:/`);\n  }\n\n  const filePath = rest;\n  // Path of the password-protected folder this path is in, or null when it is open (or unlocked).\n  const lockFor = async password => {\n    if (!authConfig.enable_password_file_verify) return null;\n    const folder = filePath.slice(0, filePath.lastIndexOf('/') + 1);\n    const ids = await gd.folderIds(folder);\n    const at = ids ? await gd.lockedAt(ids, password) : -1;\n    return at < 0 ? null : '/' + folder.split('/').filter(Boolean).slice(0, at).map(s => s + '/').join('');\n  };\n\n  if (method === 'POST') {\n    const body = await request.json().catch(() => ({}));\n    const lock = await lockFor(body.password);\n    if (lock) return passwordNeeded(lock);\n    if (filePath.endsWith('/')) {\n      const result = await gd.listPath(filePath, body.page_token, Number(body.page_index) || 0);\n      result.data.files = await Promise.all(result.data.files.map(f => publicFile(f, gd, visitor)));\n      return json(result);\n    }\n    const file = await gd.getFile(filePath);\n    if (!file) return json({ error: { message: 'File not found' } }, 404);\n    return json(await publicFile(file, gd, visitor));\n  }\n\n  if (filePath.endsWith('/') || url.searchParams.has('a')) {\n    return htmlResponse(shell({ page: filePath.endsWith('/') ? 'list' : 'file' }, { current: gd.order }));\n  }\n\n  // Direct path download, e.g. /0:/Movies/file.mp4\n  if (gd.root.protect_file_link && !fromThisSite(request, url)) return directLinkPage(url);\n  if (await lockFor()) return redirect(`${path}?a=view`); // the file page asks for the password\n  const file = await gd.getFile(filePath);\n  if (!file) return messagePage('Not found', 'This file does not exist.', 404);\n  return download(gd, file.id, request, url.searchParams.get('inline') === 'true', url.searchParams.get('fmt'));\n}\n\nexport default {\n  async fetch(request) {\n    try {\n      return await handleRequest(request);\n    } catch (err) {\n      console.error(err && err.stack ? err.stack : err);\n      const msg = dev_mode ? String(err && err.message) : 'Something went wrong. Please try again.';\n      if (request.method === 'POST') return json({ error: { message: msg } }, 500);\n      return messagePage('Server error', msg, 500);\n    }\n  },\n};\n";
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
  { k: 'accent_color', t: 'ui', s: 'ui', type: 'color', d: '#2e90d1', label: 'Accent colour' },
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
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%232e90d1'/%3E%3Cpath d='M9 22V10h7l2 2h5v10z' fill='white'/%3E%3C/svg%3E">
  <script>
    (function () { var t = localStorage.getItem('gdi-gen-theme'); if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; document.documentElement.dataset.theme = t; })();
  </script>
  <style>
    :root {
      --accent: #2e90d1; --green: #10b981; --red: #ef4444; --amber: #f59e0b;
      --radius: 14px; --radius-sm: 10px;
      --font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
      --bg: #fbfbfc; --surface: #fff; --surface-2: #f4f5f6; --surface-hover: #f5f6f7; --border: #e8e9ec;
      --text: #1d1f23; --muted: #6b6f77; --topbar: rgba(251,251,252,.82);
      --shadow: 0 1px 2px rgba(20,22,26,.04);
      --accent-soft: color-mix(in srgb, var(--accent) 10%, transparent);
      --accent-text: color-mix(in srgb, var(--accent) 72%, #000);
      --green-soft: color-mix(in srgb, var(--green) 12%, transparent);
      color-scheme: light;
    }
    :root[data-theme="dark"] {
      --bg: #1b1c1f; --surface: #232528; --surface-2: #2b2d31; --surface-hover: #2d3034; --border: #34373c;
      --text: #eeeff1; --muted: #a3a7ae; --topbar: rgba(27,28,31,.82);
      --shadow: 0 1px 2px rgba(0,0,0,.16);
      --accent-soft: color-mix(in srgb, var(--accent) 20%, transparent);
      --accent-text: color-mix(in srgb, var(--accent) 65%, #fff);
      --green-soft: color-mix(in srgb, var(--green) 16%, transparent);
      color-scheme: dark;
    }
    *, *::before, *::after { box-sizing: border-box; }
    html { scroll-behavior: smooth; scroll-padding-top: 76px; }
    body { margin: 0; font: 14px/1.55 var(--font); color: var(--text); -webkit-font-smoothing: antialiased;
      background: var(--bg); }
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
    .logo { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; color: #fff; background: var(--accent); }
    .chip { font-size: 11.5px; font-weight: 600; padding: 2px 9px; border-radius: 999px; background: var(--accent-soft); color: var(--accent-text); }
    .spacer { flex: 1; }
    .icon-btn { width: 36px; height: 36px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); display: inline-grid; place-items: center; cursor: pointer; color: var(--muted); transition: .15s; }
    .icon-btn:hover { color: var(--text); background: var(--surface-hover); text-decoration: none; }

    /* Layout */
    .page { max-width: 1120px; margin: 0 auto; padding: 28px 20px 60px; display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 28px; }
    .hero { grid-column: 1 / -1; padding: 8px 0 4px; }
    .hero h1 { margin: 0 0 6px; font-size: clamp(24px, 3.2vw, 32px); letter-spacing: -.02em; line-height: 1.2; }
    .hero h1 span { color: var(--accent-text); }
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
    .num { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; font-weight: 600; font-size: 13px; color: var(--accent-text); background: var(--accent-soft); flex: none; }
    .num.ok { background: var(--green); color: #fff; }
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
    .btn.primary { background: var(--text); border-color: transparent; color: var(--bg); }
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
