# Google Drive Index

A fast, serverless Google Drive directory listing that runs on **Cloudflare Workers**. Browse, search, preview and stream your Drive files through a modern web interface. No server or database needed.

**v3** puts the whole web UI inside the worker. You get **one paste-ready `worker.js`** with no CDN files to host.

## Features

- My Drive, folders and Shared Drives, with several drives on one site
- List, grid and poster views, thumbnails, sorting, instant filtering, infinite scroll
- **Film and series pages:** posters, artwork, IMDb rating, plot, cast, trailer and episode titles, found from the file names. No API key needed. See [Film details](#film-details).
- **Home rows:** Continue watching, My list and Recently added
- **Quality menu** when a folder holds the same film in several sizes. See [Video quality](#video-quality).
- **Play all, download all, or select** files and folders, on the site or in VLC and other players. See [below](#play-download-or-select-many-files).
- Search one drive or all drives
- Full-window player: episode list, Up next, skip intro (when the file's chapters mark one), sleep timer, and film details while paused
- Smooth seeking in every player: arrow keys or J and L jump 10 seconds, 0 to 9 jump to tenths of the video, and a double tap works on phones. New positions are read out by screen readers. Preview pictures show on the seek bar in Movi.
- Video with **Movi** (default): switches between the audio languages and subtitles stored inside MKV and MP4 files, remembers each visitor's language, and plays many MKV files other players can't. It downloads about 3 MB the first time. `.m3u8` playlists and browsers too old for Movi use ArtPlayer.
- Or **ArtPlayer**: subtitle switcher, subtitle size and offset, playback speed, aspect ratio, flip, picture-in-picture, screenshot, hotkeys, and mobile gestures and lock. Plyr, Video.js, DPlayer, JW Player and the browser's own player are also available.
- **Multiple subtitles:** `.srt`, `.vtt` and `.ass` files named like the video (`Movie.en.srt`, `Movie.French.srt`) are found automatically and listed by language. Visitors can also load a subtitle file from their own device.
- Videos resume where the visitor stopped
- Music player with a folder playlist, 10-second jumps, speed and media keys
- Previews: image gallery with ←/→, PDF, text and code, and Markdown
- Google Docs, Sheets, Slides and Drawings export (PDF, DOCX, XLSX, CSV and others)
- `HEAD.md` and `README.md` rendered above and below folder listings
- Light, dark and automatic themes with a configurable accent colour; works on mobile
- Signed, expiring download links that support seeking (HTTP Range), optionally locked to the visitor's IP
- Optional login with local users, KV or D1, and optional "Sign in with Google"
- Region and ASN blocking, direct-link protection, per-folder `.password` files (see [Access rules](#access-rules))

## Which way should I deploy?

| | Good for | You need | To update |
|---|---|---|---|
| [Copy and paste](#deploy-copy-and-paste) | No coding at all | A browser | Generate the code again and paste it |
| [From Git](#deploy-from-git-with-cloudflare) | No tools to install | A browser and a GitHub account | Sync your fork; change settings in Cloudflare |
| [From your computer](#deploy-from-your-computer-with-wrangler) | Changing the code | Node.js | Pull and run `npm run deploy`; change settings in Cloudflare |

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

## Deploy from Git with Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Humanpredator/Google-Drive-Index)

The button copies this repo to your account and asks for the settings. To connect your own fork instead, go to **Workers & Pages → Create → Import a repository** and set the **Deploy command** to `npm run deploy`.

You don't need the values up front. The first deploy adds placeholder secrets, and your site shows a setup page listing what is missing. Open the Worker's **Settings → Variables and Secrets**, replace `CLIENT_ID`, `CLIENT_SECRET` and `REFRESH_TOKEN`, and select **Deploy**. Later deploys never change what you entered.

The site lists **all of My Drive** by default. To share only one folder, set `DRIVE_ID` to its ID before you add the other values. See [Environment variables](#environment-variables) for everything you can set.

For a private site, also set `ENABLE_LOGIN` to `true` and choose an `ADMIN_PASSWORD`. The username is `admin`.

With the default deploy command `npx wrangler deploy` the site works the same, but no placeholders are created: add the secrets yourself using the names above.

### Get the Google values

1. In Google Cloud Console, enable the **Google Drive API** and create an OAuth client ID of type **Desktop app**. That gives you `CLIENT_ID` and `CLIENT_SECRET`.
2. `REFRESH_TOKEN`: use the sign-in step of the [generator](https://humanpredator.github.io/Google-Drive-Index/), which needs only a browser. With the code on your computer, `npm run login` gets it for you.
3. `DRIVE_ID` (optional): the last part of the folder's address in Google Drive. Without it, the site lists all of My Drive.

If the OAuth consent screen is still in **Testing**, Google ends the refresh token after 7 days. Publish the app to avoid that.

## Deploy from your computer with Wrangler

```sh
npm install
npm run login    # asks for your client ID, client secret and drive, then opens Google sign-in
npm run deploy
```

`npm run login` stores your answers and the refresh token as secrets on your own Cloudflare Worker. Nothing is saved in the project folder. It asks Google for read-only access.

To update later, pull the new code and run `npm run deploy`. It keeps your settings. Change them any time in the Cloudflare dashboard under **Settings → Variables and Secrets**: see [Environment variables](#environment-variables) for the full list. Run `npm run login` again only for a new refresh token, Google client or drive.

The Worker's name is set in [`wrangler.toml`](wrangler.toml).

**Which build is running?** The generator page, the first line of the generated code and your site's footer all show the version and a build number, such as `v3.3.1 (1a2b3c4)`. Matching numbers mean the same code. Settings don't affect the number.

## Local development

```bash
npm install
cp .dev.vars.example .dev.vars   # then: npm run login
npm run dev                      # http://localhost:8787
npm run dev:generator            # generator at http://localhost:8788
```

`wrangler dev` runs `npm run build` first and rebuilds whenever `src/` or `generator/` changes. `.dev.vars` holds your settings for running locally and is git-ignored. While it exists, `npm run login` saves there and `npm run deploy` uploads its values, replacing the ones in Cloudflare. Run `npm run build` and commit `dist/` and `docs/` after any change, so the paste-ready files and the hosted generator stay current.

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
| `scripts/deploy.js` | `npm run deploy` deploys and keeps your settings, or adds placeholder secrets to a Worker that isn't set up |
| `scripts/login.js` | `npm run login` asks for your Google values, signs in and stores them as Worker secrets |
| `scripts/cloudflare.js` | Shared by the two scripts above |
| `scripts/keys.js` | `npm run keys` prints fresh encryption keys |
| `schema.sql` | Users table for `login_database: "D1"` |

## Environment variables

For sites deployed from Git or from your computer. Set them in the Cloudflare dashboard under the Worker's **Settings → Variables and Secrets**, or in `.dev.vars` when running locally. Your code doesn't change, and later deploys keep them. An empty value or `replace-me` counts as not set.

| Name | Needed | Default | What it does |
|---|---|---|---|
| `CLIENT_ID` | Yes | | Google OAuth client ID |
| `CLIENT_SECRET` | Yes | | Google OAuth client secret |
| `REFRESH_TOKEN` | Yes | | Google refresh token for that client |
| `DRIVE_ID` | No | `root` | What to list: `root` for all of My Drive, or the ID of a folder or shared drive |
| `DRIVE_NAME` | No | `My Drive` | Name shown for that drive. `npm run login` fills in the real name |
| `DRIVE_TYPE` | No | Worked out from `DRIVE_ID` | `root`, `folder` or `shared_drive`. Set it only if a shared drive doesn't open |
| `SITE_NAME` | No | `Google Drive Index` | Site title |
| `ENABLE_LOGIN` | No | `false` | `true` asks visitors to sign in. The username is `admin` |
| `ADMIN_PASSWORD` | With login | | Password for `admin` |
| `CRYPTO_BASE_KEY` | No | Created for you | Encrypts links and sessions, 64 hex characters. Changing it signs everyone out and ends existing download links |
| `HMAC_BASE_KEY` | No | Created for you | Signs links and sessions, 64 hex characters. Same effect when changed |
| `MOVIE_INFO` | No | `true` | `false` turns off [film details](#film-details), so no titles are sent to the film catalogue |
| `GDI_ENV` | No | `production` | `development` shows visitors the real error message instead of a general one |

Use the **Secret** type for `CLIENT_SECRET`, `REFRESH_TOKEN`, `ADMIN_PASSWORD` and the two keys.

Deploying again keeps these values. `wrangler.toml` contains none of them, and `keep_vars = true` in it tells Cloudflare to leave your variables and secrets alone. Two things do change on a deploy:

- **KV and D1 bindings** added only in the dashboard are removed. Add them to `wrangler.toml` too (examples are in the file).
- **A local `.dev.vars` file**, if you have one, is uploaded by `npm run deploy` and replaces the values on Cloudflare.

Everything else, such as the theme, video player and more users, is set in the code (below) or on the generator page. Code from the generator already contains your values, so change those by generating it again.

## Configuration

Everything is in the config block at the top of `src/worker.js` (or `dist/worker.js`); each option has a comment next to it. The main ones:

- `authConfig.roots`: the drives to show. `type` is `root` (My Drive), `folder` or `shared_drive`. A root can carry its own `client_id`/`client_secret`/`refresh_token` or `service_account_json`.
- `authConfig.enable_login`, `users_list`, `login_database`, `login_days`: sign-in.
- `authConfig.file_link_expiry`, `enable_ip_lock`, `disable_anonymous_download`: download links.
- `crypto_base_key` / `hmac_base_key`: 64 hex characters each (`npm run keys`). If left empty they are derived from your credentials.
- `uiConfig.theme` (`auto`/`dark`/`light`), `accent_color`, `default_view` (`list`/`grid`), `display_size`, `display_time`, `render_readme_md`, `show_quota`, `debug_mode` and the other UI switches. `movie_info` turns film details on or off, and `home_rows` the rows on the home page.
- `player_config.player`: `movi` (default), `artplayer`, `plyr`, `videojs`, `dplayer`, `jwplayer` or `native`. `subtitles` turns folder subtitle detection on or off, and `remember_position` turns resume on or off.
- `domains_for_dl` with `uiConfig.second_domain_for_dl`: serve downloads from other Worker domains. Deploy the same code on each one. The main site still serves thumbnails and small previews (text, README.md and subtitles, up to 2 MB).

### Film details

The Worker reads the title, year, season and episode from the file or folder name and looks them up in [Cinemeta](https://v3-cinemeta.strem.io), a free catalogue that uses IMDb IDs. IMDb itself has no free public API.

- **Good names give good matches:** `Inception (2010).mkv`, `Breaking.Bad.S01E02.mkv`, or folders like `Breaking Bad/Season 1`. Names such as `Show S2 - 05`, `Show Ep 05`, `Show - 05 [1080p]` and `05. Title` also work for a series.
- **Wrong or no match?** Open the video's **⋯** menu and choose **Wrong title?** or **Find film details**. That fixes it in your browser. To fix it for everyone, put the IMDb ID in the name: `Parasite {tt6751668}.mkv`.
- **What is sent:** your Worker sends the title, year or IMDb ID to Cinemeta. Visitors' browsers load the pictures from `metahub.space` and trailers from YouTube, and trailers only when opened. Set `MOVIE_INFO` or `movie_info` to `false` to turn all of this off.

### Play, download or select many files

Every folder has these buttons:

- **Play all** plays the videos one after another, in the order shown. A folder without videos plays its music.
- **Play all in** makes one playlist file for VLC or another player. On iPhone and iPad it can also open Infuse with the first 50.
- **Download all** starts the downloads one by one, or saves the links as a text file for a download manager. Use a download manager for many or very large files: it can continue after a break.
- **Select** picks files and folders to play, open in a player, download or copy the links of. It also works in search results. `allow_selecting_files` turns it off.

All of them include the folders inside, up to 300 folders at a time. Folders locked with a `.password` file are left out unless the visitor has unlocked them. A film with several versions is played once. At the top of a drive that has only folders, just **Select** is shown. Links in saved playlists and lists stop working after `file_link_expiry` days (7 by default).

### Open in another player

**Open in** on a video or song lists the players for the visitor's device:

| Device | Players |
|---|---|
| Windows | VLC, PotPlayer, mpv, any other player |
| Mac | VLC, IINA, mpv, any other player |
| Linux | VLC, mpv, any other player |
| Android | VLC, MX Player, mpv, 1DM, or any app that plays the file |
| iPhone, iPad | VLC, Infuse, nPlayer |

- **VLC and "Other player" on a computer** download a small playlist file. Open it and the video plays from your site. VLC for Windows can't be opened by a link.
- **mpv on a computer** needs [mpv-handler](https://github.com/akiirui/mpv-handler).
- **Copy stream link** works with any player that has "Open network stream" or "Open URL".
- These players don't have the visitor's login or page, so they can't open files when `disable_anonymous_download`, `direct_link_protection` or `protect_file_link` is on.

### Video quality

Google Drive doesn't give other apps the smaller copies it makes for its own player, and a Worker can't convert video. So the quality menu lists the versions **you** have: put them in the same folder with the quality in the name.

```text
Inception.2010.1080p.mkv
Inception.2010.720p.mkv
Inception.2010.480p.mkv
```

They show as one film. Switching keeps your place, and the choice is remembered. In Movi, **Auto** picks one to suit the connection. To make a smaller version with [FFmpeg](https://ffmpeg.org), keeping every audio track:

```sh
ffmpeg -i Inception.2010.1080p.mkv -map 0 -vf scale=-2:720 -c:v libx264 -crf 22 -preset medium -c:a copy -c:s copy Inception.2010.720p.mkv
```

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
