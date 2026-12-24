<h1 align="center">lyrics</h1>

<p align="center">
  <img alt="Runs in the browser" src="https://img.shields.io/badge/platform-browser-f5f5f7?style=for-the-badge&labelColor=1c1c1e">
  <img alt="Sign-in optional" src="https://img.shields.io/badge/sign--in-optional-f5f5f7?style=for-the-badge&labelColor=1c1c1e">
  <img alt="Word-level karaoke" src="https://img.shields.io/badge/karaoke-word%20level-f5f5f7?style=for-the-badge&labelColor=1c1c1e">
  <img alt="Vercel" src="https://img.shields.io/badge/hosted%20on-Vercel-f5f5f7?style=for-the-badge&labelColor=1c1c1e">
</p>

<p align="center">
  <a href="https://yoshik.xyz/lyrics"><b>Open lyrics</b></a>
  &nbsp;·&nbsp;
  <a href="#features">Features</a>
  &nbsp;·&nbsp;
  <a href="#faq">FAQ</a>
  &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a>
  &nbsp;·&nbsp;
  <a href="#local-dev">Local dev</a>
</p>

<p align="center"><a href="https://yoshik.xyz/lyrics"><img src="docs/search.webp" width="880" alt="Searching for a song, opening it, and following the words line by line"></a></p>

**Search a song, read the words.** No account needed. Follow along by pressing one button when the song starts, or by tapping the line you hear. Connect your Spotify account and `live.html` follows your playback with word-level karaoke, powered by Apple Music syllable timings where available, plus play, pause and skip controls.

It's the standalone version of the synced-lyrics overlay on [yoshik.xyz](https://yoshik.xyz) (the [personal](https://github.com/yoshik08/personal) repo): same UI, same lyrics pipeline and same karaoke engine, but with per-user Spotify sign-in instead of one server-side account.

<table>
  <tr><td><b>Where</b></td><td><a href="https://yoshik.xyz/lyrics">yoshik.xyz/lyrics</a>, in the browser</td></tr>
  <tr><td><b>Needs</b></td><td>Nothing for search. Following your playback needs a Spotify account, and its controls need Premium</td></tr>
  <tr><td><b>Sign-in</b></td><td>Spotify OAuth (PKCE). Tokens stay server-side in an encrypted cookie and never reach the browser</td></tr>
  <tr><td><b>Lyrics</b></td><td>Apple Music syllable timings, lrcmux and NetEase word timings, and LRCLIB lines</td></tr>
</table>

## Features

<p align="center"><a href="https://yoshik.xyz/lyrics/live.html"><img src="docs/wall.webp" width="880" alt="The live page: the whole song on one wall, word by word, then the sheet with thirteen styles"></a></p>

- **Thirteen styles**: Poster, Wall, Record, Icons, Messages, Focus, Reels, Stars, Drift, Lens, Lens and icons, Code and Lines. Arrow keys, a sideways swipe or "Change style" switch between them. A song without word timing uses the same wall, a line at a time.
- **Search without signing in** (`index.html`, `find.js`): songs and covers come from the iTunes catalogue, words from Apple Music first (by exact track), then LRCLIB, lrcmux and NetEase.
- **Try the live styles first.** A made-up song plays on `live.html` until you connect.
- **Size, font and colour**, remembered in your browser. By default the colours come from the album cover.
- **Playback controls** (Premium): play, pause, next, previous, and a click on the progress bar jumps there.
- **Per-song sync.** The sync pill's +/- adjusts that song only. It's saved per track and shown on the pill when set; hold to reset.
- **Headphones mode** (button or `H`): shows lyrics 225 ms later to match Bluetooth audio delay. Off by default.

## FAQ

**Do I need Spotify Premium?**
To see lyrics, no. Play, pause and skip need Premium: Spotify refuses playback control for free accounts.

**Why are the lyrics a little early or late?**
Different lyrics sources run slightly ahead or behind. Use the sync pill's +/- to adjust that song; it's remembered for that track only. If you listen over Bluetooth, turn on Headphones mode.

**Can the page control my Spotify?**
Only when you press a playback button. All Spotify calls stay server-side, and your tokens never reach the browser.

**Why is the 225 ms headphone delay what it is?**
It's the owner's measured value for their headphones (`HEADPHONES_MS` in `script.js`), not a universal one.

## How it works

- **Pages**: `/` is the search and the reader (`index.html`, `find.js`, `api/search.js`), open to everyone.
  `live.html` follows Spotify; until you connect it plays a made-up song.
- **The wall** (`wall.js`, `wall.css`): words or whole lines, one spring for the scroll, drag or tap to move. The same
  two files run on yoshik.xyz and yoshik.xyz/play.
- **OAuth**: `api/auth/login.js` starts Spotify PKCE
  (`code_verifier`/`code_challenge` S256 + `state` in a 10-min httpOnly
  cookie). `api/auth/callback.js` validates state, exchanges the code for
  tokens (PKCE public client — `client_id` only, no client secret), and sets
  an AES-256-GCM encrypted session cookie (`lyrics_session`, httpOnly,
  Secure, SameSite=Lax, 30-day Max-Age) holding
  `{ access_token, refresh_token, expires_at, premium }`.
- **Session**: `api/_session.js` decrypts the cookie per request and refreshes
  the access token server-side when expired (refresh token rotation handled).
  Only a 4xx from Spotify's token endpoint counts as logged out; a network
  error or Spotify outage is reported as transient so the page retries.
  `api/auth/status.js` → `{ loggedIn, premium }`;
  `api/auth/logout.js` clears the cookie.
- **Player**: `api/player.js` returns the user's currently playing track in
  the same shape the sync engine expects
  (`playing`, `progressMs`, `durationMs`, `title`, `artist(s)`, `image`,
  `url`, `trackId`, `isrc`, `deviceId`, `premium`, timing fields incl.
  Spotify's state-change `spotifyTs`) — 401 when logged out. Falls back to
  recently-played when nothing is playing. A Spotify/network hiccup returns
  `{ transient: true }` so the page keeps the current track instead of
  flashing "nothing playing". The recently-played fallback needs the
  `user-read-recently-played` scope, so it works for sessions that signed in
  after that scope was added. The ISRC is fetched once per track (and cached)
  because Apple lyrics are looked up by ISRC.
- **Playback**: `POST api/playback.js?action=play|pause|next|previous` — Premium
  only (403 `{error:'premium_required'}` otherwise; any other method is 405).
  A command Spotify refuses (e.g. pausing something already paused) is a 409
  `{error:'restricted'}` and never logs you out. All Spotify calls stay
  server-side; tokens never reach the browser.
- **Lyrics**: `api/lyrics.js`, `api/_apple-ttml.js` and
  `api/_karaoke-calib.js` are copied verbatim from the personal site (Apple
  syllable timings → lrcmux/NetEase word timings with LRCLIB/YTMusic
  calibration → LRCLIB lines). Misses and failures are cached for 30s only;
  real hits for an hour.
- **Styles** (`styles.js`): one stage, all looks a function of the playback position. `ui.js` is the room around it: panels, demo song, choices. Ideas for several styles come from [Verci](https://www.verci.xyz), a lyrics app for Mac and Windows; the code here is our own.
- **Karaoke** (`karaoke.js` + `karaoke.css`), used by Icons, Drift and both Lens styles: Verci-style per-word display.
  One focus word on a tilted highlight box, earlier words linger in a muted
  secondary colour, upcoming words fade in small. Four styles — Ship, Fisheye,
  Fisheye Visual, Visual (keys 1-4) — and a settings bar for the lyric /
  highlight / secondary colours, remembered in localStorage. `demo.html` runs
  the engine on placeholder lyrics with a play/pause/scrub bar.
- **Clock**: Spotify is asked every 2 s. A change of its `timestamp` (play, pause, skip, scrub) starts the
  clock over.
- **Sync offsets**: each source is corrected by how early or late it really runs,
  measured on 24 songs against syllable timings (NetEase words +40 ms, KuGou −80,
  Deezer +130; LRCLIB lines +40). The clock believes the freshest of the last twelve
  answers from Spotify and eases corrections in
- **Headphones** (button or `H`): a manual, per-browser toggle, OFF by default,
  that shows lyrics 225 ms later to match Bluetooth audio delay. 225 ms is the
  owner's measured value (`HEADPHONES_MS` in `script.js`), not a universal one.

## Required env vars

Set these in Vercel → this project's Environment Variables.

| var | purpose |
|---|---|
| `SPOTIFY_CLIENT_ID` | Spotify app client id (PKCE public client — no secret needed) |
| `SESSION_SECRET` | random 32+ char string for AES-256-GCM session encryption |
| `SPOTIFY_REDIRECT_URI` | optional override; defaults to `https://yoshik.xyz/lyrics/api/auth/callback` |
| `APPLE_MEDIA_USER_TOKEN` | Apple Music media-user-token: enables the Apple word-sync lyrics provider |

`api/lyrics.js` also reads `APPLE_DEV_TOKEN` if set (otherwise it scrapes one)
and uses `APPLE_MEDIA_USER_TOKEN` for the Apple word-sync provider.

Never hardcode secrets — everything above comes from `process.env`.

## Spotify app setup

Add this redirect URI to the Spotify app's allowlist (Spotify Developer
Dashboard → app → Settings → Redirect URIs):

```
https://yoshik.xyz/lyrics/api/auth/callback
```

No changes to the app's client secret are needed (PKCE flow).

## Edge routing (done outside this repo)

In [yoshik-proxy](https://github.com/yoshik08/yoshik-proxy)'s `vercel.json`,
`/lyrics` permanently redirects to `/lyrics/`, and these rewrites send the
rest to this project:

```json
{ "source": "/lyrics/", "destination": "https://<this-project>.vercel.app/" },
{ "source": "/lyrics/:path*", "destination": "https://<this-project>.vercel.app/:path*" }
```

## Local dev

```bash
npm i -g vercel   # if needed
vercel dev        # serves index.html + api/ functions
```

Pull the env vars with `vercel link --project lyrics && vercel env pull .env.local`
(`.env*` and `.vercel` are gitignored) and use a Spotify app redirect URI of
`http://localhost:3000/api/auth/callback` via `SPOTIFY_REDIRECT_URI` for local
testing.

Tests (no network needed): `node --test api/*.test.mjs`.

## Notes and assumptions

- The lyrics pipeline, the sync clock and the karaoke engine are copied from the personal site and kept in step with it. Fix bugs there first, then copy them here.
- This repo's `vercel.json` only caps API functions at 10 s. It has no rewrites of its own.
- The display face (Bricolage Grotesque, `assets/fonts/Bricolage-wdth.woff2`,
  78 KB) is bundled with the app and referenced by a **relative** url, so it
  resolves both on `*.vercel.app` and under the `/lyrics/` mount. (The old
  185-file karaoke font stylesheet is gone: the new engine uses one face.)
- Frontend API calls use **relative** URLs (`api/player`, …) so the app
  works under the `/lyrics/` mount path.
- Post-login/logout redirects target `/lyrics/` (the production mount).
- `api/lyrics.js` edge-caches per query+mode: hits for an hour
  (`s-maxage=3600, stale-while-revalidate=86400`), misses for 30 s
  (`s-maxage=30`), exactly as on the personal site.

The songs, artists and covers in the pictures are invented.
