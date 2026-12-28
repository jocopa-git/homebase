# HomeBase

Household chore + calendar dashboard. Read `docs/handover.md` before
making changes: architecture, decisions, known issues. (`docs/` is
git-ignored and exists only on the development machine.)

## Stack
- `index.html` is the entire app: vanilla HTML/CSS/JS, no build step, no framework, no deps.
- `netlify/functions/gcal-token.js`: Google OAuth code exchange + refresh (needs Node 18+ for global fetch).
- `.github/workflows/keepalive.yml`: pings Supabase Mon + Thu so the free tier doesn't pause.
- Supabase: one table `homebase` (key, value jsonb), eight keys. Open RLS, no auth.
- Runs on a wall tablet in Fully Kiosk Browser (old WebView, `fully.*` JS API), plus phones and a laptop.

## Deploy
- Deploy = commit to `main`. Netlify (project `patrixbournehouse`) auto-deploys.
- NEVER drag-and-drop: Netlify only parses the function on a git build, so Google sign-in silently 404s.
- There are no tests. Check changes by opening `index.html` in a browser; calendar sign-in only works on the deployed site.
- Commit message = version number (e.g. `2.5.1`). Bump the version shown in the menu (`id="appVersion"` in `index.html`) and the version line in `docs/handover.md`.

## Rules
- The repo is public and the site root is published. Never commit keys, tokens or URLs of private services.
  Credentials live in Netlify env vars (`GCAL_CLIENT_SECRET`), GitHub secrets (`SUPABASE_URL`, `SUPABASE_KEY`) and device localStorage.
- Never store credentials in Supabase.
- Supabase is JSON blobs: change the client, never the schema. New fields must be optional so old data still loads.
- Every save writes all eight keys. Only `completions` and `skips` merge across devices; anything else is last-write-wins.
- Removing a key from `completions` or `skips` must call `markRemoved(key)`, or the next save re-adopts it from Supabase.
- Dates are local `YYYY-MM-DD` strings parsed with `T12:00:00`. Never use `toISOString()` for dates, and never
  divide millisecond differences without `Math.round` (clock changes add or drop an hour).
- Occurrence keys are `taskId_YYYY-MM-DD`. Ticks go in `completions`, auto-dismissals in `skips`.
- Escape user text with `esc()` before putting it in HTML.
- Keep the Fully Kiosk fallbacks (`typeof fully !== 'undefined'`) so the app still works in a normal browser.
