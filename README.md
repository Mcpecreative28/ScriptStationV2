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

AM Finder currently searches these 12 public sources:

| Platform | Discovery | Scan coverage |
| --- | --- | --- |
| TikTok | Direct public search + web index | Public metadata and comments where accessible |
| YouTube | Public Innertube search + web index | Video metadata and public comments |
| Instagram | Web index | Public caption/metadata; comments best effort |
| Facebook | Web index | Public Meta oEmbed metadata |
| X | Web index | Public post metadata; replies unavailable |
| Threads | Web index | Public Meta oEmbed metadata |
| Bluesky | Public AT Protocol search + web index | Public posts and thread replies |
| Mastodon | Web index | Public status and conversation context on supported instances |
| Snapchat | Web index | Public page metadata |
| Kwai | Web index | Public page metadata |
| Twitch | Web index | Public page metadata |
| Vimeo | Web index | Vimeo oEmbed metadata |

The engine distinguishes **search results**, **candidate-only**, **scanned**, and **failed** states. Search coverage does not imply that comments or replies were available. Deep scanning is limited to the highest-ranked candidates per request to keep serverless execution within its time budget.

### Native social search provider (recommended)

AM Finder can use SocialCrawl's native platform search as its primary discovery source for TikTok, Instagram, YouTube, Facebook, Threads and X. This avoids relying only on public HTML search pages that may return HTTP 403/500 from serverless hosting.

1. Create an account at https://www.socialcrawl.dev/ and copy the API key. The provider currently documents 100 starter credits without a credit card.
2. In Vercel, open **Project → Settings → Environment Variables**.
3. Add `SOCIALCRAWL_API_KEY` with the key value for Production (and Preview only if you intentionally use Preview).
4. Redeploy after the variable is saved. Never add the key to a `VITE_*` variable or frontend code.

The integration calls `GET /v1/search/multi` for the selected supported platforms. Each successful platform page is currently 1 credit; empty and failed platforms are not charged. A full search across six supported platforms can therefore use up to 6 credits when all six return results. Repeated cached searches may be free. Check the provider's current balance and pricing before repeated use.

Without this key, AM Finder keeps its existing public-only fallback paths. The other six sources (Bluesky, Mastodon, Snapchat, Kwai, Twitch and Vimeo) continue using their existing public protocol/index or metadata paths. No third-party provider can guarantee unrestricted access to every platform or every comment.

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


## AM Finder — free scraper engine

AM Finder no longer requires SocialCrawl or any paid search credits. Its built-in discovery uses:
- YouTube public InnerTube search (WEB and Android clients), including newer lockup video cards.
- TikTok public search-page hydration plus a best-effort TikWM public search fallback.
- Google/Bing public-index discovery through Jina Reader for the other supported platforms.
- Existing platform-specific public metadata/comment scanners for candidate verification.

These sources are unofficial/public surfaces. They can rate-limit or change without notice; a provider failure is reported as unavailable rather than being presented as a genuine zero-result search. Public indexing is not guaranteed to find every post, and private/login-gated comments are not scraped.

### Optional self-hosted scraper on Cloudflare Workers Free

The repository includes `workers/amfinder-scraper`, a separate no-paid-credit discovery worker for TikTok and YouTube. It can be deployed on a Cloudflare Workers Free account and called by the Vercel API as an additional source.

1. In Cloudflare, create a Worker named `scriptstation-amfinder-scraper`.
2. Paste the contents of `workers/amfinder-scraper/src/index.js` into the Worker editor, or connect this repository and set the Worker root directory to `workers/amfinder-scraper`.
3. Set the Worker secret `AMFINDER_SCRAPER_TOKEN` to a long random value. The Worker refuses requests until this secret exists.
4. Deploy the Worker and open its `/health` URL. It should return `ok: true`.
5. In Vercel Project Settings → Environment Variables, add:
   - `AMFINDER_SCRAPER_URL`: the deployed Worker base URL (without a trailing slash).
   - `AMFINDER_SCRAPER_TOKEN`: the exact same secret configured in Cloudflare.
6. Redeploy Production only after reviewing and merging the corresponding GitHub PR.

The Worker endpoint is `POST /v1/search` with JSON `{ "song": "Memory Reboot", "platforms": ["youtube", "tiktok"] }`. It returns normalized candidates and per-platform diagnostics. The Vercel API validates every returned URL against the requested platform allowlist before accepting it.

No SocialCrawl request is made by the updated code. The old `SOCIALCRAWL_API_KEY` environment variable is not read; revoke the old key at the provider if you no longer intend to use that service.
