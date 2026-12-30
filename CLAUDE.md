# HomeBase

Household chore + calendar dashboard. Read `docs/handover.md` before
making changes: architecture, decisions, known issues. (`docs/` is
git-ignored and exists only on the development machine.)

## Stack
- `index.html` is the entire app: vanilla HTML/CSS/JS, no build step, no framework.
- One outside file: the Supabase library (`supabase-js`), loaded from a CDN in `<head>`, pinned to an exact
  version with an `integrity` value. It is used for sign-in only; data calls are plain `fetch`.
- `functions/gcal-token.js`: Cloudflare Pages Function at `/gcal-token`, Google OAuth code exchange + refresh.
- `.github/workflows/keepalive.yml`: pings Supabase Mon + Thu so the free tier doesn't pause.
- Supabase project shared with the Simple Life task app (`jocopa-git/simple-life`). HomeBase owns only the
  `public.homebase` table (key, value jsonb), eight keys. Sign-in is Supabase Auth.
- Runs on a wall tablet in Fully Kiosk Browser (`fully.*` JS API, no passkeys), plus phones and a laptop.

## Deploy
- Deploy = commit to `main`. Cloudflare Pages auto-deploys to https://chores.thecoopers.app.
- The Cloudflare site must stay linked to GitHub. Never create or deploy it by upload, connector or `wrangler`:
  an upload-only site cannot be switched to automatic deploys.
- The old Netlify site (`patrixbournehouse`) is frozen on v2.5.1 as a fallback during the move. `netlify.toml` and
  `netlify/functions/` stay until it is retired. Do not delete the Netlify site without asking.
- There are no tests. Check changes by serving the folder on localhost and opening it in a browser; calendar
  sign-in only works on the deployed site.
- Commit message = version number (e.g. `2.6.0`). Bump the version shown in the menu (`id="appVersion"` in
  `index.html`) and the version line in `docs/handover.md`.

## Rules
- The repo is public and the site root is published. Never commit secrets: the Supabase service-role or secret
  key, the Google client secret, Home Assistant tokens, passwords.
  The Supabase project address and publishable key in `index.html` are public by design and are the only
  exception. Secrets live in Cloudflare Pages settings (`GCAL_CLIENT_SECRET`), GitHub secrets
  (`SUPABASE_URL`, `SUPABASE_KEY`) and device localStorage.
- Shared Supabase project: do not create, change or drop anything outside `public.homebase`. No migration files,
  no `supabase db push`, no `supabase config push`. Run SQL as one-off statements, shown to Joe first, and record
  them in `docs/handover.md`. Add to shared sign-in settings; never replace them.
- Do not add `package.json`, `node_modules` or a `supabase/` folder. Run tools from a folder outside the repo.
- Never store credentials in Supabase.
- Supabase is JSON blobs: change the client, never the schema. New fields must be optional so old data still loads.
- Every save writes all eight keys. Only `completions` and `skips` merge across devices; anything else is last-write-wins.
- Removing a key from `completions` or `skips` must call `markRemoved(key)`, or the next save re-adopts it from Supabase.
- Data calls must `await needToken()` first so they carry a current sign-in token. Nothing may sync, fire
  webhooks or show the photo frame while signed out (`appStarted` is false).
- A failed session renewal must never sign the tablet out: only an explicit sign-out shows the sign-in screen.
- Dates are local `YYYY-MM-DD` strings parsed with `T12:00:00`. Never use `toISOString()` for dates, and never
  divide millisecond differences without `Math.round` (clock changes add or drop an hour).
- The Simple Life task app (`jocopa-git/simple-life`) reads `public.homebase` read-only and keeps its own copy of
  the due-date rules: `getDueDatesInRange`, `getTaskSections`, `awayScanFloor`, `isCleared` and the date helpers.
  Any change to those, or to the shape of `tasks`, `members`, `completions`, `skips`, `away` or `settings`, needs a
  matching change there: tell Joe so he can pass it on.
- The task app never writes to `public.homebase`. It adds rows to `simple_life.chore_requests` (its table) and
  HomeBase applies them in `checkChoreRequests()`. HomeBase only reads, claims and finishes those rows; it never
  inserts, deletes or changes that table's structure. Ticking must go through `setOccurrenceDone()`, which is not a toggle.
- Occurrence keys are `taskId_YYYY-MM-DD`. Ticks go in `completions`, auto-dismissals in `skips`.
- Escape user text with `esc()` before putting it in HTML.
- Keep the Fully Kiosk fallbacks (`typeof fully !== 'undefined'`) so the app still works in a normal browser.
