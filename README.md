# 11:11 – Make a Wish

Next.js App Router, React, TypeScript and SQLite. The original [index.html](index.html) remains an unchanged reference for browser comparisons. Next.js renders the app from [src/app](src/app).

## Run locally

Use Node.js 24 with its built-in SQLite module. With nvm installed, run these commands in the repository.

```sh
nvm install
nvm use
npm ci
npm run dev
```

Open [11:11](http://localhost:3000), [sign in](http://localhost:3000/#login) or open the [admin dashboard](http://localhost:3000/admin). Email registration and login work without any external service. Email ownership verification and password recovery are outside this flow.

## Create an administrator

Run this once in a terminal with the app's database settings. Replace the example address and name. The command prompts for a password without echoing it.

```sh
npm run admin -- create admin@example.com "Site administrator"
```

There are no built-in credentials. Use a new account for the first administrator. For non-interactive setup, supply `ADMIN_PASSWORD` from a secret manager for that command only. The CLI needs the development dependencies.

To change an existing account's role, first verify its owner independently. Registration accepts an email address without verifying its inbox. The commands below revoke that user's sessions. The last administrator cannot be demoted.

```sh
npm run admin -- promote member@example.com
npm run admin -- demote member@example.com
```

The dashboard provides aggregate totals, search and pagination. It supports hiding or restoring public wishes and replies, plus suspending and restoring members. Suspending a member ends their sessions and hides their public activity. The dashboard never returns private wish text.

## How the app works

- A guest sees the original Hitesh profile, sample wishes and counts. The preview stays separate from the real community. Select the profile, then its avatar or the active **My Vault** tab to sign in. The same sign-in screen opens after releasing a wish and choosing **Sign in to track your wishes**.
- Guest wishes stay in session storage in the current browser tab until sign-in. Closing that tab can discard them. Sign-in imports the drafts into SQLite once. Sample cards and their preview reactions are never imported.
- [My Vault](http://localhost:3000/#vault) contains the user's wishes. Status changes, completions, live visibility, hearts and replies persist in SQLite. A wish starts private. Only its owner can publish or take it down.
- The [Live feed](http://localhost:3000/#live) shows up to 100 recent public wishes with the latest 100 visible replies per wish. Sign in to react or reply. The active community views refresh every 15 seconds and after writes.
- The [profile](http://localhost:3000/#profile) shows personal counts and public wishes. Completion streaks count consecutive UTC dates. [Discover](http://localhost:3000/#explore) ranks other people's recent live wishes by word overlap with the user's latest 50 wishes. Comparison runs in the browser.
- The public landing page loads only the session identity. Personal wish text stays out of its HTML, metadata, social preview, sitemap and crawler summary.

## Configure and deploy

Copy [.env.example](.env.example) to `.env.local` for overrides. The default development server accepts its local origin. No credentials or database files belong in Git.

1. Set `SITE_URL` to the exact public HTTPS origin, including any nonstandard port, for the build and runtime. Search metadata defaults to `https://11-11.page`, inferred from the repository name. Rebuild after changing the domain. The running server uses this setting for origin checks, cookies and OAuth redirects.
2. Run one Node.js deployment with a private, writable persistent volume. Set `DATABASE_PATH` to a file there. It defaults to `data/wishes.sqlite`. The server creates the directory and schema on first use. Ephemeral serverless filesystems lose data. Back up the database with SQLite's online backup tools, and protect backups like the database itself.
3. For Google sign-in, configure a Google OAuth web client with the exact redirect URI `https://your-domain.example/api/auth/google/callback` or `http://localhost:3000/api/auth/google/callback` for development. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the server. Without them, the Google button returns to the email sign-in option. Google and password accounts do not link automatically.
4. Only enable `TRUST_PROXY=1` if a trusted reverse proxy replaces client-supplied `X-Real-IP` and prevents direct access to the server. Otherwise the app uses a shared authentication rate limit in addition to per-email limits.
5. Install dependencies, build and start the Node.js server, then provision an administrator against the same persistent database.

```sh
npm ci
npm run build
npm start
```

### Deploy on Render

The root [render.yaml](./render.yaml) defines a Node.js web service with a 1 GB persistent disk mounted at `/var/data`. It stores SQLite at `/var/data/wishes.sqlite` and uses Node.js 24.24.0. A persistent disk requires a paid Render service; review Render's current pricing before applying the Blueprint. Set `SITE_URL` to the exact public HTTPS origin during setup.

Deploy and test the generated `onrender.com` URL before moving a custom domain from another host. Once the service works, add the custom domain in Render, update its DNS records as Render instructs, and set `SITE_URL` to that domain. Keep the service to one instance because the SQLite disk cannot be shared across instances.

## Search and AI discovery

The public page is prerendered with the original heading, canonical URL, description, Open Graph and Twitter preview, plus linked WebSite, WebPage and WebApplication JSON-LD. [src/lib/site.ts](src/lib/site.ts) supplies the site identity. The original artwork and typefaces are served locally. Both font licenses are in [public/fonts](public/fonts).

- `/robots.txt` allows public pages and assets for standard search and AI crawlers while excluding the API and admin routes. Those routes also send no-index headers and enforce access checks where needed.
- `/sitemap.xml` lists only the public homepage. Personal hash views are states of that page.
- `/llms.txt` provides a short, optional machine-readable description of the public service.

After deployment, verify the domain with Google Search Console and Bing Webmaster Tools and submit the sitemap. Check that any CDN or firewall allows the public crawler traffic you want. These steps support discovery. Search providers decide indexing, rankings and AI citations.

## Verification

```sh
npm run lint
npm run typecheck
npx playwright install chromium firefox webkit
npm test
```

`npm test` runs the SQLite and API tests, builds the production app and runs Playwright against a separate database on port 3187. `npm run test:server` runs the backend suite alone. `npm run test:e2e` reuses an existing production build. Browser tests compare the original and new pages at three viewport sizes, check HTML without JavaScript, and exercise guest, account, publishing and admin flows.

## Code map

| Directory | Responsibility |
| --- | --- |
| `src/app` | Page, layout, metadata, public styles and crawler files |
| `src/app/admin` | Admin access, dashboard and scoped styles |
| `src/app/api` | HTTP endpoints for accounts, wishes, community and moderation |
| `src/components` | Wish form, dialogs, profile, discovery, vault and live feed |
| `src/components/sky` | Canvas rendering, parallax and release animation |
| `src/server` | SQLite schema, accounts, sessions, validation, moderation and wish queries |
| `src/lib` | Contracts, site settings, guest drafts, client requests and similarity scoring |
| `tests` | Server, browser, visual parity and search checks |
