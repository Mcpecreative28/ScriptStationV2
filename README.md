# ScriptStationV2

A community workspace for developer resources, scripts, snippets, Baileys tooling, and public discovery utilities.

ScriptStationV2 is built as a mobile-first web application with a responsive desktop workspace. The interface uses a dark editorial visual system, compact navigation, and a keyboard-first command palette.

## Features

- Browse and publish script resources and snippets.
- Explore Baileys documentation and community resources.
- Discover public links and media resources.
- AM Finder: search for Alight Motion preset references using a song title, partial lyric, or sound name.
- Responsive desktop sidebar, mobile bottom navigation, and quick navigation with Ctrl/Cmd + K.
- Firebase Authentication and Firestore integration.

## AM Finder coverage

AM Finder currently searches these 17 public sources:

| Platform | Discovery | Detail scan |
| --- | --- | --- |
| TikTok | Public page search + web index | Video metadata; comments best-effort through the available public provider |
| YouTube | Innertube search + web index | Public video metadata and comments where available |
| Instagram | Web index | Public caption/embed and Meta oEmbed fallback; comments best-effort |
| Facebook | Web index | Public Meta oEmbed and page metadata |
| X | Web index | Public post metadata fallback; replies are not scanned |
| Threads | Web index | Public Meta oEmbed and page metadata |
| CapCut | Web index | Public page metadata |
| Reddit | Web index | Public page metadata; hosted Data API access is not assumed |
| Telegram | Web index | Public channel preview posts |
| Pinterest | Web index | Public pin metadata; API search is not assumed |
| Bluesky | AT Protocol public search + web index | Public post and reply thread |
| Mastodon | Web index | Public status and conversation context on supported instances |
| LinkedIn | Web index | Public page metadata |
| Snapchat | Web index | Public page metadata |
| Kwai | Web index | Public page metadata |
| Twitch | Web index | Public page metadata |
| Vimeo | Web index | Public Vimeo oEmbed metadata |

The engine distinguishes **search results**, **candidate-only**, **scanned**, and **failed** states. Search coverage does not imply that comments or replies were available. Deep scanning is limited to the highest-ranked candidates per request to keep serverless execution within its time budget.

### Access and reliability

- Public-only. Private posts, login-only content, DMs, and restricted account data are not accessed.
- No CAPTCHA bypass, proxy rotation, or identity/session spoofing.
- Platform capabilities differ. Official APIs may require credentials, approval, or app review.
- Public-page parsing and unofficial endpoints can change or be rate-limited. A failed source is reported separately from a successful search with no matches.
- Meta oEmbed is used only for public Instagram, Facebook, and Threads embeds. Bluesky and Mastodon use their public protocol/API surfaces where available.

## Tech stack

- React + TypeScript
- Vite
- Tailwind CSS v4
- Firebase Authentication and Firestore
- GSAP for restrained interface motion
- Node.js serverless endpoints for AM Finder discovery and scanning

## Run locally

```bash
npm install
npm run dev
```

Build and run the regression tests:

```bash
npm run build
```

## Firebase setup

1. Create or select the Firebase project.
2. Enable Google Authentication.
3. Create a Firestore database.
4. Add the web configuration to `.env.local` using `.env.example`.
5. Deploy `firestore.rules`.
6. Enable App Check in production.
7. Set the admin custom claim `admin=true` from a trusted server/Admin SDK. Never rely on frontend email checks.

## ImgBB

The ImgBB key is intentionally not used by the frontend. Handle uploads through a trusted serverless function with `IMGBB_API_KEY` stored as a server-side environment variable.

## Production hardening

Before opening additional untrusted workflows, add or verify server-side rate limiting, abuse detection, security headers/CSP, sanitized rich text, URL allowlisting, transactional counters, audit logs, and isolated code execution.

## Main routes

`/`, `/login`, `/scripts`, `/scripts/upload`, `/scripts/:id`, `/snippets`, `/baileys`, `/rooms`, `/marketplace`, `/dashboard`, `/admin`, `/search`, `/amfinder`, `/downloader`, `/anime`, `/aniwan`.
