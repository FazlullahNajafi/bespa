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

## Google sign-in needs the redirect allowed

The site offers Google as well as a password, because the owner's own account was
created with Google and so has no password — a sign-in form alone locked out the only
super administrator there is.

Supabase will refuse to send the browser back unless the address is on its allow list.
**Dashboard → Authentication → URL Configuration → Redirect URLs**, add both:

```
https://fazlullahnajafi.github.io/bespa/**
http://localhost:5174/**
```

While you are there, **Site URL** is still `http://localhost:3000`, which is Supabase's
default and nobody's address. It is what a password-reset mail points at.

The redirect comes back to `?admin=1`, not `#admin`, and that matters: Supabase returns
its tokens in the hash fragment, so a hash route is overwritten the moment the redirect
lands and the reader is dropped on the public page, signed in, with no idea what
happened. `src/App.tsx` reads either.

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

## The panel

Three tabs: an overview of real counts, **Admins** (search a person, grant them a
village, block or district, revoke it again) and **Waiting** (pending places and
photos, approve or turn down).

### Why this needed a migration, not just a screen

`admin_grants` is the privilege table. It had one policy — `user_id = auth.uid()` —
and no insert, update or delete policy at all, which is why making an admin was a SQL
statement run by hand. That default was right and is unchanged: the table is still
unwritable through RLS.

What `20261226120000_admin_panel.sql` adds is security-definer functions, each calling
`assert_super_admin()` as its first statement. The check is in the function body, not
in a GRANT and not in the page — the October escalation came from a GRANT that read
narrower than it was. `supabase/tests/admin_panel.test.sql` asserts all sixteen cases,
the important one being that an ordinary villager cannot grant themselves a village
and that nothing is written while they try.

A super administrator still cannot mint another one: `admin_grants_role_is_scoped`
allows only `panchayat_admin` and `district_admin`, and `profiles.roles` remains
not user-writable.

`admin_find_people` returns email addresses, which nothing else in this project does.
That is deliberate and gated: an administrator has to tell two people named Najafi
apart before handing one of them a village's megaphone. The search argument is
required, so the function cannot be used to walk the whole user table.

### Still not built

**The driver review queue.** `go_live` refuses anybody who is not
`is_verified_driver`, and since DigiLocker lapsed a driver photographs their licence
instead. `driver_review_queue()` and `review_driver_document()` exist in the database
and nothing calls them, which is why only one driver is verified. Deliberately
postponed, not forgotten.

## Changing the logo

Replace **`web/public/logo.svg`** and nothing else. The header mark and the favicon
both read that one path, through `web/src/brand.tsx`.

Keep it square. The header draws it at 34px and the favicon at 16px, and a wide logo
shrinks to nothing in both. It sits on Suru Dawn indigo `#2B3A6B`, so a light or white
mark reads best; if the logo carries its own background, drop the `background` on
`.mark` in `styles.css` rather than compositing one logo on another.

Moving to a PNG means two lines: `LOGO` in `brand.tsx` and the `<link rel="icon">` in
`index.html`.

**Add an `og:image` at the same time.** The link previews in `index.html` carry title
and description but no picture, because a preview wants a 1200x630 PNG and inventing
one before the logo exists would be drawing branding nobody chose. This link will
travel by WhatsApp more than anywhere else, and a preview with a picture is the
difference between a forwarded link being opened and ignored.

## Deploying

`.github/workflows/pages.yml` builds `web/` and publishes it to GitHub Pages on any
push to `main` that touches `web/`. Pages rather than Vercel or Netlify because this
repository is already here and already public — no new account, no new service,
nothing to bill.

**One manual step, once:** Settings → Pages → Build and deployment → Source →
**GitHub Actions**. Until that is done the workflow runs and the deploy step fails
with "Pages is not enabled". There is no way to set it from a shell without a token.

The site then lives at `https://fazlullahnajafi.github.io/bespa/`.

Two things about that URL are load-bearing:

- **It is a subpath, not a domain root.** Vite is told through `PAGES_BASE`, and
  without it every asset URL points at `/` and the page loads blank while 404ing for
  its own JavaScript.
- **Routing is a hash**, `#admin`, which needs no server rewrites. A path-based router
  would 404 on reload, because Pages serves files and knows nothing about routes.

The two `VITE_*` values are written into the workflow rather than kept as repository
secrets. Neither is secret — both are already committed in `eas.json` in this public
repository and ship inside every APK — and a missing secret is how the announce job
failed in under a second, 58 times, without anybody noticing. The `sb_secret_` key is
a different thing and must never appear there.

**Testing the Pages build on Windows needs `export MSYS_NO_PATHCONV=1` first.** Git
Bash reads `/bespa/` as a path and rewrites it, so the build silently comes out with
`href="/Program Files/Git/bespa/..."`. CI runs on Ubuntu and is unaffected.
