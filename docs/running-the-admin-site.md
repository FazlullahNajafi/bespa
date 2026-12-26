# The admin site

`web/` is a small website: one public page describing Bespa, and a sign-in for whoever
runs it. It is a separate Vite project with its own `package.json`, not part of the
Expo app.

## Why it is not part of the app

The Expo web build does not work and is not meant to — `npm run web` exists only
because it is a fast way to iterate, and the real bundle fails on `expo-sqlite`'s
`wa-sqlite.wasm`. Web is not a target for the app.

Keeping administration out of the APK is the other half. Nothing an administrator needs
ships to a 2 GB handset in a village, and a screen for looking at a photographed
driving licence wants a real screen.

## Running it

```bash
npm install --prefix web     # first time only
npm run dev --prefix web     # http://localhost:5174
```

`.claude/launch.json` has it as `bespa-admin-site` if you would rather use the
preview pane.

It needs `web/.env`, which is gitignored. Copy `web/.env.example` and fill in the
publishable key — the same `EXPO_PUBLIC_SUPABASE_ANON_KEY` the app uses, which is
already committed in `eas.json`.

**The `sb_secret_` key must never go in `web/.env` or anywhere under `web/`.** A
single-page app serves its own source to every visitor, and that key maps to
`service_role`, which bypasses every policy in the database.

## How the sign-in decides

Signing in proves who somebody is and nothing more. The page then reads
`profiles.roles` and looks for `super_admin`; an account without it is signed straight
back out, because leaving a live session on a page marked "administrator" invites
somebody to go looking.

That check is a courtesy, not the boundary. The boundary is row-level security:
`has_role('super_admin')` short-circuits `admins_geo`, so the database refuses a
non-administrator whatever the page chooses to draw.

## It is kept out of the app's toolchain on purpose

Four places had to be told about `web/`, and each would have failed in its own way:

- **`tsconfig.json`** includes `**/*.ts`, so without `web` in `exclude` the app's
  typecheck would try to compile a React DOM project with React Native's config.
- **`metro.config.js`** watches the project root. A second `node_modules` under `web/`
  gets crawled on every start, and two copies of React in one haste map is a
  resolution error that reads like a Metro bug.
- **`eslint.config.js`** ignores `web/*`; the site has different rules.
- **`package.json`**'s jest config ignores `<rootDir>/web/`.

CI does not build the site yet. Add a job when it is deployed.

## Deploying

Not deployed anywhere. `npm run build --prefix web` writes `web/dist`, which is static
files — Cloudflare Pages, Vercel and Netlify all serve it free. Set the two `VITE_*`
variables in the host's own environment settings rather than committing a `.env`.

## What it does not do yet

No administration tools. The three worth building, in order of what they unblock:

1. **The driver review queue.** `go_live` refuses anybody who is not
   `is_verified_driver`, and since DigiLocker lapsed a driver photographs their
   licence instead. `driver_review_queue()` and `review_driver_document()` already
   exist in the database; nothing anywhere can call them. That is why only one driver
   is verified.
2. **Admin grants**, which is `docs/making-someone-an-admin.md` run by hand.
3. **Places and gallery moderation** — both have `pending` rows and no reviewer.

Each is deliberately absent rather than half-built.
