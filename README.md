# Google Drive Index

A fast, serverless Google Drive directory listing that runs on **Cloudflare Workers**. Browse, search, preview and stream your Drive files through a modern web interface. No server or database needed.

**v3** puts the whole web UI inside the worker. You get **one paste-ready `worker.js`** with no CDN files to host.

## Features

- My Drive, folders and Shared Drives, with several drives on one site
- List and grid views, image thumbnails, sorting, instant filtering, infinite scroll
- Search one drive or all drives
- Video with **Movi** (default): switches between the audio languages and subtitles stored inside MKV and MP4 files, remembers each visitor's language, and plays many MKV files other players can't. It downloads about 3 MB the first time. `.m3u8` playlists and browsers too old for Movi use ArtPlayer.
- Or **ArtPlayer**: subtitle switcher, subtitle size and offset, playback speed, aspect ratio, flip, picture-in-picture, screenshot, web fullscreen, hotkeys, and mobile gestures and lock. Plyr, Video.js, DPlayer, JW Player and the browser's own player are also available.
- **Multiple subtitles:** `.srt`, `.vtt` and `.ass` files named like the video (`Movie.en.srt`, `Movie.French.srt`) are found automatically and listed by language. Visitors can also load a subtitle file from their own device.
- Videos resume where the visitor stopped
- Previews: audio with a folder playlist, image gallery with ←/→, PDF, text and code, and Markdown
- Google Docs, Sheets, Slides and Drawings export (PDF, DOCX, XLSX, CSV and others)
- `HEAD.md` and `README.md` rendered above and below folder listings
- Light, dark and automatic themes with a configurable accent colour; works on mobile
- Signed, expiring download links that support seeking (HTTP Range), optionally locked to the visitor's IP
- Optional login with local users, KV or D1, and optional "Sign in with Google"
- Region and ASN blocking, direct-link protection, per-folder `.password` files (see [Access rules](#access-rules))

## Deploy: copy and paste

1. Open the **generator**: **https://humanpredator.github.io/Google-Drive-Index/**
2. Fill in your Google credentials and drives, set any of the options, then click **Generate**.
3. In the Cloudflare dashboard, go to **Workers & Pages → Create → Worker**, then **Edit code**. Paste the generated code and click **Deploy**.

The hosted generator runs entirely in your browser. Your credentials go only to Google (to exchange the auth code and detect your drives) and are never sent to GitHub or any other server.

The generator page lists every config option, grouped into sections: Security & Access, Listing & Downloads, Branding, Look & Behaviour, Media Players, and Login. Your choices are saved in the browser for next time.

You can also edit the config block at the top of [`dist/worker.js`](dist/worker.js) by hand and paste that file instead.

### Other ways to run the generator

- **As your own Worker:** paste [`dist/generator.js`](dist/generator.js) into a new Worker.
- **Locally:** `npm run dev:generator` (Worker version) or `npm run dev:pages` (GitHub Pages version at http://localhost:8789).
- **Your own GitHub Pages copy:** fork this repo, then go to **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/docs`, and save.

## Deploy with Wrangler

```bash
npm install
npx wrangler secret put CLIENT_ID
npx wrangler secret put CLIENT_SECRET
npx wrangler secret put REFRESH_TOKEN
npx wrangler secret put CRYPTO_BASE_KEY   # values from: npm run keys
npx wrangler secret put HMAC_BASE_KEY
npm run deploy
```

Every value written as `env('NAME', …)` in the config can come from a Worker variable or secret, so credentials never have to live in the code.

## Local development

```bash
npm install
cp .dev.vars.example .dev.vars   # add your CLIENT_ID / CLIENT_SECRET / REFRESH_TOKEN
npm run dev                      # http://localhost:8787
npm run dev:generator            # generator at http://localhost:8788
```

`wrangler dev` runs `npm run build` first and rebuilds whenever `src/` or `generator/` changes. `.dev.vars` is git-ignored. Run `npm run build` and commit `dist/` and `docs/` after any change, so the paste-ready files and the hosted generator stay current.

## Project layout

| Path | What it is |
|---|---|
| `src/worker.js` | Worker source: config, Drive API, auth, signed links and routes |
| `src/app.js` | Web UI (plain JavaScript, no framework) |
| `src/app.css` | Web UI styles |
| `generator/worker.js` | Config generator (form, option list and code generation) |
| `scripts/build.js` | Builds `dist/worker.js` (UI embedded), `dist/generator.js` (template embedded) and `docs/` (generator for GitHub Pages) |
| `dist/` | Built, paste-ready workers (committed) |
| `docs/` | Built static generator served by GitHub Pages (committed) |
| `scripts/keys.js` | `npm run keys` prints fresh encryption keys |
| `schema.sql` | Users table for `login_database: "D1"` |

## Configuration

Everything is in the config block at the top of `src/worker.js` (or `dist/worker.js`); each option has a comment next to it. The main ones:

- `authConfig.roots`: the drives to show. `type` is `root` (My Drive), `folder` or `shared_drive`. A root can carry its own `client_id`/`client_secret`/`refresh_token` or `service_account_json`.
- `authConfig.enable_login`, `users_list`, `login_database`, `login_days`: sign-in.
- `authConfig.file_link_expiry`, `enable_ip_lock`, `disable_anonymous_download`: download links.
- `crypto_base_key` / `hmac_base_key`: 64 hex characters each (`npm run keys`). If left empty they are derived from your credentials.
- `uiConfig.theme` (`auto`/`dark`/`light`), `accent_color`, `default_view` (`list`/`grid`), `display_size`, `display_time`, `render_readme_md`, `show_quota`, `debug_mode` and the other UI switches.
- `player_config.player`: `movi` (default), `artplayer`, `plyr`, `videojs`, `dplayer`, `jwplayer` or `native`. `subtitles` turns folder subtitle detection on or off, and `remember_position` turns resume on or off.
- `domains_for_dl` with `uiConfig.second_domain_for_dl`: serve downloads from other Worker domains. Deploy the same code on each one. The main site still serves thumbnails and small previews (text, README.md and subtitles, up to 2 MB).

### Users in D1 or KV

- **D1:** create a database, run [`schema.sql`](schema.sql) on it, add your users to the `users` table, and bind it to the Worker as `DB`. Then set `login_database` to `"D1"`. With Wrangler, the commands are in [`wrangler.toml`](wrangler.toml); in the dashboard, use the database's Console and the Worker's **Bindings** settings.
- **KV:** create a namespace, add one key per user (username → password), and bind it as `ENV`. Then set `login_database` to `"KV"`.

## Access rules

- **Only the drives in `roots` are shared.** Search results, `/findpath` and `/?driveid=` skip anything outside them, even if the account can see it. `search_all_drives` means every drive in `roots`.
- **`.password` files** (with `enable_password_file_verify`) protect a folder and everything inside it. If a subfolder has its own `.password`, that one applies there. Protected files are left out of search, and the `.password` file itself is never served. Changing a password takes effect right away; adding or removing a `.password` file takes up to a minute. Download links that were already issued work until they expire.
- **`direct_link_protection`** (whole site) and **`protect_file_link`** (one drive) only accept downloads opened from this site. They stop hotlinking and embedding; they do not replace login, because visitors can click Continue.
- **KV users:** usernames ending in `_session` or `_ip` are reserved and can't sign in.

## URLs

| URL | Purpose |
|---|---|
| `/0:/path/` | Folder listing for drive 0 |
| `/0:/path/file.mp4?a=view` | File preview page |
| `/0:/path/file.mp4` | Direct download |
| `/0:search?q=term` | Search |
| `/?driveid=FILE_ID` or `/findpath?id=FILE_ID` | Jump to a file by its Drive ID |
| `/download.aspx?t=…` | Signed download link (add `&inline=true` to view in the browser) |

## Upgrading from v2

- Download links and login sessions from v2 stop working; users sign in again and links are regenerated automatically.
- The UI no longer loads from jsDelivr. Old Bootstrap-specific `uiConfig` keys are ignored, and old Bootswatch theme names map to dark or light.
- The worker now uses the ES modules format, which D1 requires.
- The `/copy` endpoint and the Hyperdrive/MongoDB placeholders were removed.

## License

MIT. Originally created by Parveen Bhadoo.
