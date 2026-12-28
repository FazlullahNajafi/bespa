# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

Bespa is a community app for Kargil district, Ladakh — an Expo (SDK 57) React Native app
on Supabase. `spec/` holds the written specification; it is the authority
for product decisions, and files cite it (`spec 08.6`, `spec 02.2`) rather than restating
it. Read the cited section before changing behaviour it governs.

`docs/architecture.md` is the orientation map: every directory and what each file
carries, what is built and how we know, and what the next four phases hold. It is for
someone arriving at the repo; keep it in step when the shape of the repo changes.

**The target is Android.** iOS and web are not the audience. `npm run web` exists because
it is the fast way to iterate here, not because the browser is a target — say "verified on
web" when that is what happened, because it is evidence, not proof. Three real defects
(tofu tab icons, the keyboard covering the submit button, content drawn under the status
bar) were invisible on web and appeared immediately on a device.

## Environment

**The project lives at `D:\apps\bespa`. Do not move it back under OneDrive.** It was
there, and OneDrive dehydrated `node_modules` into cloud placeholders — 1,183 of 4,000
sampled files. Reading one triggers a download, which made jest fail with
`UNKNOWN: unknown error, read` before a single test could load, and also caused stuck file
locks and slow installs. C: is chronically near-full; D: has room.

**Supabase runs on 553xx, not the 543xx defaults** (55321 api, 55322 db, 55323 studio,
55324 mailpit), set in `supabase/config.toml`. Windows reserves TCP 54271–54570 for WinNAT
on this machine, which covers every default port. The failure is confusing: `supabase
start` aborts after creating containers with no published ports, so `docker ps` shows
everything healthy while nothing on the host can reach it. Check with
`netsh interface ipv4 show excludedportrange protocol=tcp`.

**`supabase start` aborts if `analytics` (Logflare) or `vector` is unhealthy**, and on
the way out it tears down every other container — including the database — so the symptom
is "the whole stack vanished" rather than "one optional service failed". Neither is used
by this app. Start without them:

```bash
npx supabase start -x logflare,vector,supavisor,imgproxy,realtime
```

`storage-api` used to be excluded too and no longer can be: the `images` bucket is real
from 20261103140000, and without that container an upload fails while the database looks
perfectly healthy. CI still excludes it, because pgTAP needs Postgres and nothing else.

**The Supabase CLI exits 0 when it fails.** It reports the error as a JSON object on
stdout and still returns success, so a backgrounded `supabase start` is announced as
"completed, exit code 0" with the stack in pieces. Check the output, never the exit code.

A failed start can also leave a container holding the name while the CLI believes it is
gone, and the next attempt dies with `Conflict. The container name "/supabase_db_bespa"
is already in use`. `supabase stop --no-backup` clears it.

Docker's engine on this machine wedges regularly, leaving orphaned AF_UNIX sockets that no
file API can delete (error 1920). The fix is to rename the directory, not delete the file:
rename `%LOCALAPPDATA%\Docker\run` and `%LOCALAPPDATA%\docker-secrets-engine`, recreate
them empty, and restart Docker Desktop (a per-user install, at
`%LOCALAPPDATA%\Programs\DockerDesktop`).

## DigiLocker (licence verification)

The provider is **Sandbox** — `sandbox.co.in`, an aggregator in front of DigiLocker.
"Sandbox" is the company's name, **not an environment**: `key_live_…` really are
production keys hitting `api.sandbox.co.in`, and every call is billable. The environment
is the key prefix, which is why `_shared/sandbox.ts` derives the base URL from the key
rather than configuring the two apart.

Three edge functions — `digilocker-start`, `digilocker-callback` (deployed
`--no-verify-jwt`), `digilocker-finish`. The API secret can pull a person's government
documents, so it lives only in Supabase's secret store; an APK is a zip file and nothing
goes in the bundle. `supabase functions deploy` **segfaults on this host** (`exit 139`,
the same Docker-bundling fault as the disabled edge runtime) — deploy with `--use-api`,
which bundles server-side.

**`supabase secrets set` can set one of two and report success.** `SANDBOX_API_SECRET`
landed and `SANDBOX_API_KEY` held some other value entirely, which authenticates as
nothing: every call 502s, the app says "DigiLocker could not be reached", and the
function logs are not readable from this shell. `secrets list` prints a **SHA-256 of each
value**, so it can be checked without ever revealing one:

```bash
npx supabase secrets list   # compare `value` against sha256 of what you meant to set
```

That comparison is the only cheap way to tell a wrong key from a provider outage.

**An edge function cannot serve an HTML page.** The gateway rewrites every function
response to `Content-Type: text/plain` with `X-Content-Type-Options: nosniff` and
`Content-Security-Policy: default-src 'none'; sandbox`, so a page is displayed as its own
source with scripts, forms and navigation all inert. `digilocker-callback` was written as
a meta-refresh page and a driver who had just consented was shown a screen of markup with
no way back. It is now a **302 to an `intent://` URL** — no body for the gateway to
neutralise, and `intent://` is how Chrome (which is what a Custom Tab is) is asked to
start an Android activity, with the package named so three installed variants cannot be
confused. `S.browser_fallback_url` carries the plain scheme URL for a non-Chromium
browser. Verified on the device: Chrome → 302 → intent → dev client in the foreground.

**A `succeeded` session has not necessarily given you anything.** The status endpoint
returns `status: "succeeded"` with `documents_consented: []` when the person signed in to
DigiLocker but shared no licence — because theirs is not in DigiLocker, or because they
did not tick it on the consent screen — and the document endpoint then answers `400
Consent for driving_license not provided`. Read as a provider failure this becomes
"DigiLocker could not be reached", which is both wrong and useless: the remedy is the
photograph path, not a retry. `digilocker-finish` checks `documents_consented` and closes
the session as `no_document`, which is ours and not the provider's vocabulary.

**The scheme's landing path needs a route.** `openAuthSessionAsync` normally swallows the
redirect, but it is a real deep link and the router sees it too — without
`src/app/digilocker.tsx` the driver gets "Unmatched Route" at the end of a flow that
worked.

## Which backend the app talks to

**`.env` points at the hosted project `oibfmuwjzzbqtybwafxa`.** The local Docker stack is
still fully supported and is what the pgTAP suite and `db:reset` run against; swapping
back is two commented lines in `.env` plus `adb reverse tcp:55321`.

Use the hosted project when the phone has to work on its own — off the cable, off this
laptop, in someone else's hands. Use the local stack for schema work: it resets in
seconds, it costs nothing to destroy, and `supabase db reset` against the hosted project
would drop real users.

The hosted project issues the newer `sb_publishable_…` key rather than a legacy `anon`
JWT. Same privileges and the same env var; it simply is not a JWT, so nothing may try to
decode it. **The `sb_secret_…` key must never enter the repo, `.env`, `eas.json` or the
bundle** — it maps to `service_role` and bypasses every policy.

**Do not run `supabase config push`.** It sends the whole of `config.toml` to the linked
project, including `[auth.external.google]`, whose `secret` here is a deliberate
placeholder — the native ID-token flow never performs the web redirect exchange that a
secret authenticates. Pushing would overwrite the real secret on the hosted project and
break Google sign-in. Change hosted auth settings in the dashboard; `config.toml`
governs the local stack.

**`supabase db push --include-seed` seeds only when it also has migrations to push.** Once
the migration history is current it reports "Remote database is up to date" and silently
skips the seeds, so a project can end up with the whole schema and no geography — which
looks like a working app with an empty village picker. Load `supabase/seed/*.sql` through
the dashboard SQL editor in that case; the three files are about 350 lines in total.

## Commands

```bash
npm start                      # Expo dev server
npm run web                    # web only; .claude/launch.json has bespa-web (8082)
                               # and bespa-android (8081)
npm run typecheck              # tsc --noEmit
npm run lint                   # expo lint
npm test                       # jest
npx jest path/to/file.test.ts  # one test file
```

Database — the stack must be running for the app to do anything, since `village_id` gates
every read:

```bash
npm run db:start               # supabase start
npm run db:reset               # re-apply all migrations + seeds; after editing ANY migration
npm run db:types               # regenerate src/lib/database.types.ts from the live DB
npm run db:test                # pgTAP suite in supabase/tests/
```

One pgTAP file directly (`db:test` has no filter):

```bash
docker exec -i supabase_db_bespa psql -U postgres -d postgres -f /dev/stdin < supabase/tests/identity_rls.test.sql
```

Generators and checks. The first four write files that are committed; re-run the generator
rather than editing its output:

```bash
python scripts/check-contrast.py     # asserts spec 08.6 contrast floors against tokens.ts
python scripts/gen-icons.py          # src/components/icon.tsx, from the design export
python scripts/gen-geo-seed.py       # supabase/seed/002_*.sql, from the district spreadsheet
python scripts/geocode-villages.py   # supabase/seed/003_*.sql, hits two geocoding APIs

python scripts/i18n-export.py        # i18n.csv — 672 strings for the translator
python scripts/i18n-import.py i18n.csv   # writes src/i18n/{ur,bft-*}.json
```

**Purgi is three locales, not one.** Spec 09.4 #6 asked Latin or Perso-Arabic and was
answered 2026-11-23 with all three, Tibetan script included — `bft-Latn`, `bft-Arab`,
`bft-Tibt`, script subtags of one language, because Purgi is read in three scripts in
Kargil and picking one picks a readership. The Tibetan register is the script as a local
reads it, not literary Bhoti.

**`tokens.ts` picks its faces by language, once at import.** `FACE_SET_OF` maps each
locale to `latin`, `latinItalic`, `arabic` or `tibetan`; the scale is a frozen object 59
screens read directly, so **a change of face set needs a relaunch** and `applyLanguage`
asks for one. It used to ask only when direction flipped, which meant Urdu worked by luck
and Purgi never got its own type at all; `src/i18n/restart.test.ts` now asserts every
ordered pair of the five locales.

**Purgi in Latin script is italic, deliberately locale-wide.** It shares the alphabet
with English, so without the slant nothing on screen says which of the two you are
reading, or which strings are still falling back. Slanting only the translated strings
would report progress — useful to a translator, noise to a villager — and would need a
Text primitive in place of the raw `type.*` styles across 59 files.

**Urdu is set in Nastaliq, and the reason it was not is no longer true.** Noto Nastaliq
Urdu was bundled for it once and removed: the release of the day had Arabic and digits
and **0 of 52 Latin letters**, so naming it drew tofu for every `name_en`, plate and
phone number on an Urdu screen, for ever. Version 3.009 carries all 52 and all ten
digits as real outlines, so one face draws both scripts and the family can simply be
named. That was checked by resolving glyph ids and their bounding boxes, not by reading
a coverage table — a format-4 cmap segment can span codepoints it maps to nothing, and
the naive scan reports full coverage for a font that draws none of it.
`src/theme/tokens.test.ts` re-does that check **against the bundled file** on every run,
because swapping in another Nastaliq or a subset built to save a megabyte would bring
the bug back with the token still reading correctly and nothing else noticing.

The file is the **variable** font, one weight. Instancing statics from it came out
*larger* — 1,009 KB each against 674 — because the bulk is thousands of contextual
ligature glyphs that neither instancing nor subsetting can drop while the Arabic range
stays. Android draws the default instance, so `fontWeight` does nothing for Urdu;
Nastaliq is rarely set in more than one weight and the scale separates headings by size.
Urdu's line height is **2.5**, which is the face's own metrics (1904 up, 596 down on a
1000 unit em) rather than generosity: Nastaliq descends steeply and diagonally and at
Latin's 1.4 the tails are clipped. `bft-Tibt` still has no face and falls back to DM
Sans, which draws tofu for Tibetan — naming an unregistered family would make the text
vanish instead, which is harder to notice. `docs/translating-the-app.md` is the
translator's half.

### EAS builds and updates

Project `38b1dd9a-ff70-4697-822c-1031700383b1` on `@y7.hez`; `eas-cli` is installed and
logged in. `eas.json` has three profiles matching the three app variants in
`app.config.ts`, each pinned to its own update channel so a preview build cannot receive a
production update.

```bash
npx eas-cli build --profile development --platform android   # dev client, APK, internal
npx eas-cli build:list --limit 3                             # status
npx eas-cli build:view <id>                                  # detail, including failures
npx eas-cli update --branch preview --environment preview   --platform android -m "message"                            # ship an OTA update
```

**An update needs `--platform android` and `--environment`, or it fails twice over.**
Without `--environment` it refuses outright in non-interactive mode. Without
`--platform` it exports every platform including web, and the web bundle fails on
`expo-sqlite`'s `wa-sqlite.wasm` — the same resolution error the browser pane triggers —
so the whole publish dies after a full export. Web is not a target; always pass the flag.

**An update ships the working tree, not a commit** — the opposite of a build. Check
`git status` first, or whatever is lying around locally goes to real phones.

The first update was published 2026-10-20 to `preview`, runtime `0.1.0`, group
`1732aa18`. A device downloads on one launch and applies on the **next**, so a phone has
to be opened twice before the change is visible.

**`eas update` does not read `eas.json`'s build profile `env`, and that silently shipped
a bundle with no Supabase credentials.** The `EXPO_PUBLIC_*` values live under
`build.preview.env`, which is a *build* profile: `eas build` reads it, `eas update`
never does. `eas update --environment preview` reads the **EAS environment variables**
for that environment instead, and those held only `SENTRY_AUTH_TOKEN`. So every update
published between 2026-10-20 and 2026-12-24 carried `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_ANON_KEY` undefined, and would have bricked the app on launch:

```
[Error: Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY]
[TypeError: Cannot read property 'ErrorBoundary' of undefined]
```

The second line is the router's own error boundary failing, so there is no red screen
and no crash — the splash simply stays up for ever, which reads as a hang.

**Two bugs were concealing each other.** Updates were never being adopted (the pending
one was downloaded and then left), so nobody ever saw what adopting one did. Fixing
adoption is what made the poison visible, on an emulator rather than on a phone in
Kargil. A fix that makes a dormant path live needs that path tested before it ships.

The four values are now EAS environment variables on `preview` and `production`, as
plaintext: none is secret, and all four are already committed in `eas.json` in a public
repository. **`development` is deliberately left unset** — it points at
`127.0.0.1:55321`, which no phone can reach, so an update to it would be meaningless
rather than merely broken; a dev build loads from Metro anyway. Verify with
`eas env:list --environment <name>` before publishing. It is not enough that `eas.json`
looks right, and a new variable added to a build profile has to be added here too.

This is the same trap as the Sentry plugin two paragraphs above, one layer down: that
one was `app.config.ts` reading `process.env` at build time, this one is the app
reading it at runtime. Both fail green.

`eas env:list` and some other eas-cli subcommands **prompt for the environment** and
fail outright when stdin is not a terminal (`Input is required, but stdin is not
readable`). Pass `--environment development|preview|production` explicitly, and
`--non-interactive` on builds.

**A new app variant needs its Firebase client BEFORE its first build, not after.**
`google-services.json` currently carries one client, `com.bespa.app.dev`, and the Google
Services Gradle plugin fails the build outright on any package it cannot find:
`:app:processReleaseGoogleServices` → `No matching client found for package name
'com.bespa.app.preview'`. That is a compile failure after eight minutes, not a runtime
one — the natural assumption is that a missing Firebase app only breaks sign-in later.
Register the package in Firebase project `bespa-b215b`, re-download the file (it then
carries every registered package as separate `client` entries, and one file serves all
three variants), and commit it.

The SHA-1 is a separate question from the build. A client entry with no fingerprint is
enough to compile; Google then refuses to issue an ID token at runtime. EAS generates the
keystore in `PREPARE_CREDENTIALS`, which runs *before* Gradle — so after any attempted
build the fingerprint already exists and can be read with `eas credentials -p android`
(interactive only; there is no flag that prints it). Get it first and register the app
with it, or the sequence costs two builds.

**A config plugin's defaults are part of your manifest.** `expo-image-picker` declares
CAMERA in its own manifest and its plugin adds RECORD_AUDIO unless told otherwise, so
build `baac58eb` shipped with both while `app.config.ts` carried a comment saying the app
asks for neither. Passing `cameraPermission: false` / `microphonePermission: false` is
what actually blocks them. Check what shipped by reading the APK rather than the config:

```bash
python -c "import zipfile,re; m=zipfile.ZipFile('app.apk').read('AndroidManifest.xml').decode('utf-16-le','ignore'); print(sorted(set(re.findall(r'android\.permission\.[A-Z_]+', m))))"
```

**There is no map, and that is a decision rather than a gap.** Places (spec 03.2) wants a
list/map toggle and a drop-a-pin step. `react-native-maps` was installed, wired and then
removed on 2026-11-05: the Android map needs a Google Maps key, a key needs a billing
account on the Cloud project, and this project has none. Shipping a few MB of native map
code that can never draw a tile is the wrong trade for 2 GB handsets.

What it costs is **step 5 of the contribution flow**: without a map you can only add a
place you are physically standing at, because "use my current location" is the only way
left to set a coordinate. Everything else — the list, the category chips, search,
distances, Directions, the 150 m duplicate check — is unaffected, and the coordinate
column was always required.

`docs/setting-up-the-map.md` is the step-by-step for turning it on if billing ever
appears; `git show 1a1e7a2 -- src/components/place-map.tsx` is the component.

**The key-free route is now built, for the live board only.**
`src/components/osm-map-page.ts` draws OpenStreetMap raster tiles in a WebView —
`react-native-webview`, no key, no billing, no account — and `src/app/rides/where.tsx`
shows a van on it. Hand-rolled rather than Leaflet: the Web Mercator formulas and tile
loading are forty lines, where Leaflet would be 140 KB inlined to get pan, pinch and a
marker. Zoom is whole steps only, because a raster tile scaled between zooms is a
blurred one.

Three things about it are easy to undo by accident. **The HTML is built once**
(`useMemo` with an empty dependency list) and positions are pushed in afterwards with
`injectJavaScript`; rebuild it on every render and the board's twenty-second refetch
reloads the document, throwing away wherever the reader had panned to. **The
attribution and the `userAgent` are what OSM's tile policy asks for** — their tiles are
a volunteer service for modest use, and three villages are modest, but growth past that
needs a paid provider and nothing else changes. **`src/components/osm-map-page.test.ts`
asserts both**, plus that `window.setPositions` still exists, because renaming it
breaks nothing visibly: the map still draws and the pin simply never moves again.

Places still has no map and no drop-a-pin — the component above takes a point and shows
it, where Places needs to *choose* one.

**`version` is 0.3.0.** It went to 0.2.0 for the maps module, which is gone, but the
0.1.0 builds also predate `cameraPermission: false`, which changes the manifest; 0.3.0
is `react-native-webview`, which is native code, so a 0.2.0 build cannot run the map and
an OTA update reaching one would crash on the import rather than degrade. The
`appVersion` runtime policy means the version string is the only thing separating builds
whose native side differs, so it must not go back down.

**EAS builds the committed git state, not the working tree.** A build started before
`git commit` archives the previous commit — that is how the first attempt failed in 58
seconds, building a tree whose `package.json` lacked `expo-dev-client` while the profile
asked for a dev client. Commit first, then build.

`runtimeVersion` uses the **fingerprint** policy, so the runtime version changes whenever
anything touching the native runtime changes. With `appVersion` it is possible to add a
native module, forget to bump the version, and publish an update to a build that cannot
run it.

The EAS project id and the Sentry org/project slugs are hard-coded in `app.config.ts`
rather than read only from the environment: EAS Build evaluates that file on its own
servers, where a local `.env` does not exist, so an env-only lookup silently drops part of
the config from every build while still looking correct locally. None of the three is a
secret.

**This trap has now been walked into twice.** The second time, the Sentry config plugin
was gated on `process.env.SENTRY_ORG && process.env.SENTRY_PROJECT`; those live in `.env`,
so on EAS the condition was false, the plugin was dropped from prebuild, and preview build
`a29955ed` finished **green** while logging "Sentry native configuration is missing from
your prebuilt Android project" three times and uploading no source maps. Anything
`app.config.ts` reads from `process.env` must either be in `eas.json`'s profile `env` or
carry a hard-coded fallback — and a missing one fails silently, so check the build log's
env dump rather than the exit status. Only the genuinely secret values (SENTRY_AUTH_TOKEN)
belong in EAS environment variables alone.

### Running on the physical Android device

`docs/running-on-the-phone.md` is the same ground written for the user to follow
step by step; keep the two in step when either changes.

No emulator or system image is installed, so a real phone over USB is the only route.
Expo Go works for anything in the SDK; **a dev-client build is required for native modules
outside it**, which is why Google Sign-In is gated behind one.

```bash
npx expo start --port 8081          # via preview_start, config "bespa-android"
adb reverse tcp:8081  tcp:8081      # Metro
adb reverse tcp:55321 tcp:55321     # ONLY for the local stack; not needed when hosted

# Expo Go:
adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081"

# The dev client (com.bespa.app.dev) — note the variant scheme and the url param:
adb shell am start -a android.intent.action.VIEW   -d "bespa-dev://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081"
```

**Each variant has its own URL scheme** — `bespa-dev`, `bespa-preview`, `bespa` — because
Android lets any number of installed apps claim one scheme and then picks among them
arbitrarily. While both dev and preview declared `bespa`, the deep link above opened
preview and the dev client could only be reached with `-p com.bespa.app.dev`. Add `-p`
anyway when both are installed; it costs nothing and removes the ambiguity.

**A dev client opening on a launcher screen is not a fault.** A development build carries
your native code but no bundled JavaScript, so until it is pointed at a running dev server
it shows a launcher that resembles Expo Go. The deep link above is what loads the app;
without the `?url=` parameter it stays on that screen.

`adb reverse` is the trick that matters for the local stack: without it `127.0.0.1` means
the *phone*. **The mappings drop silently** whenever USB hiccups — re-run them before
blaming the app. Pointed at the hosted project only the Metro mapping is needed.

**`preview_start` opens a browser tab at localhost:8081, which makes Metro bundle for
web — and the web bundle fails** on `expo-sqlite`'s `wa-sqlite.wasm`. While that is in
flight the device's request dies with `java.io.IOException: unexpected end of stream`,
which reads like a broken tunnel and is not. Close the browser tab, then relaunch the
deep link.

Reading the screen without eyes on it: `adb shell uiautomator dump /sdcard/ui.xml` then
`cat` it, and `adb shell screencap -p /sdcard/s.png` + `adb pull`. In Git Bash,
`export MSYS_NO_PATHCONV=1` first or `/sdcard/...` is rewritten to a Windows path, and
pull screenshots rather than redirecting `exec-out`, which corrupts the PNG.
`adb shell input text` drops characters on long strings and `@` can jump fields — type in
short pieces and verify between them. `adb shell pm clear host.exp.exponent` is the
practical way back to a signed-out state; there is no sign-out UI yet.

## CI

`.github/workflows/ci.yml`, on push to `main` and on pull requests.

`.github/workflows/daily.yml` is the second: it imports new district notices, pushes them
to the villages they cover, and touches the project so it does not pause.
`.github/workflows/announce.yml` is the third, every 15 minutes, and runs the push step
alone — a notice a sarpanch writes is useless the morning after, while the mirror can
wait. Both share one `concurrency` group, which is what stops them reading the push queue
at the same time and sending a village two copies of one notice.

**Granting `panchayat_admin` is a hand-run SQL statement**, documented for the user in
`docs/making-someone-an-admin.md`. There is deliberately no screen: `roles` is not
user-writable, which is the fix for the October privilege escalation, and a grant screen
would be a new way in needing its own tests.

**The grant names the village; it is not a flag on the profile.** `admin_grants`
(user, geo unit, role) is the scope, and `admins_geo` reads it. Until 20261103090000 the
scope came from `coalesce(panchayat_id, village_id)` on the holder's own profile, so an
admin who changed village arrived in the new one holding its megaphone — and "officials
only" phone numbers admitted any office holder, of anywhere. `profiles.roles` still
carries `super_admin`, which is global and deliberately unpinned. The client asks
`my_admin_units()`, never the role array: a `panchayat_admin` with no grant administers
nothing. It needs
two repository secrets, `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` — that key is the
`sb_secret_` one, which belongs in GitHub's secret store and nowhere in the repo. Run it
by hand from the Actions tab with the `dry_run` input to see what it would do.

**Those secrets were never set, and the jobs had never once succeeded** — 58 announce
runs and 15 daily runs, every run there had ever been since 2026-11-02, all red. So no
notice has ever been pushed, and the keep-awake request the paragraph below depends on
has never been made. Nothing said so: every secret-consuming step failed in under a
second and the mail said only that a run had failed in four. `.github/check-secrets.sh`
is the fix for the silence — it names the missing secret in the **job summary**, which
is readable without authentication, and describes a key that is present by length and
prefix, because "set but it is the publishable key" fails in exactly the same second as
"not set". The quarter-hourly job stops *successfully* when unconfigured (96 alarms a
day about a one-time setup task is not a signal); the daily job fails, so it cannot be
forgotten. `docs/turning-on-notice-push.md` is the same ground for the user.

**A free Supabase project pauses after about 7 days of inactivity, and a paused project's
subdomain stops resolving at all** — so the app reports "you're offline" on a phone with
full signal and a working cable, and `nslookup` on the host returns NXDOMAIN. Check with
`npx supabase projects list`, which prints `"status":"INACTIVE"`; restoring is a dashboard
button, with no CLI equivalent. That is what the daily job prevents. Note GitHub disables
scheduled workflows in a repository with no commits for 60 days.

**A local pass does not mean CI passes, and the gap is `.expo/types/router.d.ts`.**
Typed routes generate that file, the dev server writes it, and it is gitignored — so it
exists here and never on a fresh checkout. With it, `useSegments()` returns a wide tuple;
without it, a one-element tuple, and `segments[1]` fails with `TS2493: Tuple type
'[string]' of length '1' has no element at index '1'`. That turned the app job red for
six commits while every local check passed. Read segments through
`(segments as readonly string[])[index]`.

To check a change the way CI will, clone and install from the lockfile rather than
trusting the working tree:

```bash
git clone . /tmp/cirepro && cd /tmp/cirepro && npm ci && npx tsc --noEmit
```

`gh` is not installed on this machine, so CI results are not visible from the shell.
The runs are readable anonymously through the API, which is the cheap way to avoid
claiming green without looking:

```bash
curl -s "https://api.github.com/repos/FazlullahNajafi/bespa/actions/runs?per_page=5"
```

(Job logs need authentication and return 403; the per-step conclusions in
`/actions/runs/<id>/jobs` do not, and are usually enough to locate the failure.) The app job runs typecheck, lint, jest, the contrast floors, and a check that the
committed `icon.tsx` still matches what its generator produces. The database job starts
Postgres alone (every other service excluded) and runs pgTAP, which also proves the
migrations apply in order to an empty database.

## Architecture

**Tenancy is `profiles.village_id`.** Every village-scoped RLS policy compares against it,
so a session without one can see nothing. Hence the auth gate in `src/app/_layout.tsx` has
*three* states, not two: signed out, signed in without a village, signed in. The middle
state routes to `(onboarding)/pick-village`, and the gate holds its decision while the
profile query is pending, so a returning user is not bounced through onboarding on every
cold start.

**Every mutation goes through the outbox** (`src/lib/outbox/`), **including when online**.
That is spec 10.3's rule and it is the point: an offline path that is a separate branch is
only exercised on a plane, and is broken by the time anyone flies. `submit()` writes to
SQLite first for durability, then drains that row immediately when there is a connection
and returns the real server result; offline it returns `queued`. That shape exists because
some callers need the answer — "you changed village 3 days ago" is something the picker has
to render. Retry policy lives in `outbox/policy.ts`, split out so it can be unit-tested
without the module reaching for SQLite at import time.

**`src/lib/net.ts` is the single connectivity source.** It feeds TanStack's `onlineManager`
and wakes the outbox. Before it existed, `refetchOnReconnect: true` was configured but
inert — on React Native that manager never changes state unless something feeds it.

**Geography is one `geo_units` table**, self-referencing via `parent_id` with an ltree
`path` maintained by trigger (`ladakh.sankoo.sankoo.sangrah`). **Ladakh's Kargil region is
four districts since 2026** — Kargil, Drass, Sankoo, Zanskar — so the picker asks for a
district now; `seed/005` and migration `20261101090000` carry the split and its evidence.
Re-parenting relies on `geo_units_repath_descendants`, which was declared `after update OF
path` and so never fired for the one thing it exists for: `UPDATE OF` means the columns
*named in the statement*, and a re-parent names `parent_id` while the BEFORE trigger
rewrites `path` underneath it. Blocks moved and every village stayed behind. Fixed in that
same migration. Villages hang off the
**block**, not off a panchayat: the Kargil source spreadsheet lists panchayats and revenue
villages as two independent columns with no mapping between them. Three entries come from
the panchayat column because residents name them as home (Gongma Minjee, Chanigund,
Badgam); the other candidates were spelling variants of villages already seeded, and
seeding those would split one village's directory across two tenancies.

The picker auto-descends any level offering exactly one option, which is why nobody taps
"Ladakh". It never auto-descends a *selectable* level — Pashkum has a single village, and
skipping it would choose the user's village for them.

**The electoral geography is a second axis, beside `geo_units` and never inside it.** A
village has two parents: a block, which is what tenancy runs on, and a panchayat halqa
inside a council constituency. They do not nest — a constituency draws halqas across block
lines — so `constituency_villages` is a join table and `geo_units` is untouched.
`my_constituency()` resolves a villager's seat and its member; no row is the ordinary
answer for a village the delimitation does not name.

**It is seeded from the Gazette, in `docs/sources/`.** `scripts/gen-constituency-seed.py`
parses S.O. 299 of 2026-11-05 — all eight councils, 100 constituencies, 229 halqas — and
**refuses to write unless the parse matches the notification's own declared counts**
(22-9-10-9-9-21-7-13). Member names and the women's reservations come from Order 93 and
Order 546, whose annexures are scans with no text layer, so those were transcribed by eye
and are marked as such. Two traps it closed: **a name is not an identity** — there are two
villages called Choskore, in different districts and different councils, so the join
matches on name *and* the district in the ltree path, with a unique index making a second
seat per village fail loudly; and **the Gazette and the revenue spreadsheet spell a third
of the villages differently** (Karkith/Karkit, Latoo/Lato (Fultuks), Phoo/Foker Phoo), so
`ALIASES` in the generator reconciles them, each pair confirmed by block. Without it the
join dropped 17 Kargil villages in silence and their residents saw no councillor.

**RLS is not access on its own.** Postgres needs a table-level `GRANT` as well, or every
policy is unreachable and the table reads as "permission denied". Each migration grants
alongside its policies — read where a `select` policy exists, write where an `update` one
does. No table grants `insert`: rows are created by security-definer functions. A new
table with policies but no grant is invisible to the app, and pgTAP is what catches it.

**A policy constrains the row; only a GRANT constrains the column.** `grant update on
profiles` behind a `using (id = auth.uid())` policy reads as "a user may edit their own
profile" and in fact permits `update profiles set roles = '{super_admin}'` — the row is
still their own. That was live until migration `20261019120000`, together with
self-writable `village_id` (walking past `set_my_village`'s 30-day limit and its audit
log) and `phone_verified` (which `is_phone_verified()` gates posting on). UPDATE is now
granted per column on the three identity tables, and `supabase/tests/profile_privacy.test.sql`
asserts each refusal. SELECT stays table-wide deliberately: a column-level SELECT grant
makes `select *` fail outright, which through PostgREST is a trap. **Any new user-writable
table needs the same treatment** — grant the columns a user may write and put the rest
behind a definer function.

**`revoke execute ... from public` does not close a function to `anon`.** Supabase's
default privileges grant EXECUTE on every new function in `public` to `anon`,
`authenticated` and `service_role` *explicitly*, and revoking from PUBLIC does not touch
an explicit grant — the ACL reads `anon=X/postgres` afterwards. That line is used
throughout this repo and had closed nothing: every definer function was callable with the
publishable key, which ships inside the APK. Most survive it by checking `auth.uid()`
themselves; six did not, because their caller was always a script or an edge function
holding the secret key, and for those the GRANT *was* the security. The worst was
`notice_push_queue`, which returns `expo_token` per user while the sender's own docstring
says the secret key is "the ONLY key that may read a push token". Migration
`20261118060000` revokes from `anon, authenticated` by name, and
`supabase/tests/function_grants.test.sql` asserts all six so a new service-key function
added without its revoke fails there rather than in a village.

**It was invisible locally and only CI saw it**, because `ci.yml` pins
`supabase/setup-cli@v1` to `version: latest` while this machine is on 2.115, and the
newer Postgres image sets those default privileges where the older one did not. The
pgTAP assertion was right in both places; only one of the two databases was telling the
truth. When a privilege test passes here and fails there, trust the failure.

**Errors never surface raw.** `src/lib/errors.ts` maps every Postgres/GoTrue failure to a
stable `ErrorCode` resolving to an `errors.*` i18n key. PostgREST reads the digits after
`PT` in a SQLSTATE as an HTTP status, which is how `PT429` becomes a 429 — a plain
`errcode = 'rate_limited'` is not a valid condition name and fails at runtime.

**All query keys come from `src/api/keys.ts`.** Keys are hierarchical so a broad
invalidation cascades. Inline key arrays are how invalidation silently breaks.

**Weather** (`src/api/weather.ts`) calls Open-Meteo directly. No proxy, because there is no
API key to protect — which also sidesteps edge functions being disabled. Spec 03.1 is
strict: the card is **hidden entirely on failure, never an error**, so every failure path
resolves to "no data" and the component returns null. It is never restored from disk; a
week-old temperature shown as current is worse than none. Coordinates come from
`my_weather_point()`, which falls back to the block when a village has no centroid — only
79 of 129 resolved, because geocoders cover small Ladakhi hamlets badly and anything
outside a Kargil bounding box is rejected rather than trusted.

**Onboarding is two gated steps, not one.** `profiles.village_id` routes to the picker;
`profiles.privacy_reviewed_at` then routes to `(onboarding)/privacy`, because spec 03.4
requires the privacy settings on a dedicated screen rather than buried in Settings — the
defaults publish a new profile to the whole village, phone number included. The flag
lives on `profiles` rather than on `privacy_settings` so the gate still costs one query
at cold start, and only `set_my_privacy` can stamp it. Offline, the privacy step marks
itself reviewed in the cache so a user is not held behind a screen they have already
answered; that is safe only because the row's current values are already in force and the
user's deltas are more restrictive, not less.

**Your own phone number is never persisted to disk.** `useMyPrivate` sets
`meta: { persist: false }`, so it is absent on an offline cold start while the rest of the
profile renders from cache. The query cache is AsyncStorage — unencrypted — and phones
are shared here, which is the same reason the session is in SecureStore. Spec 10.5's
Phase 0 exit criterion reads "reopens offline and still sees their profile"; the name,
occupation, village and member-since satisfy that, and the number deliberately does not.

**The design system is `src/theme/tokens.ts`** — the palette is the Claude Design export's
Suru Dawn (light) and Twilight (dark), in `design/` (reference only; web React, never
imported by `src/`). Screens use the semantic aliases, never raw palette entries.

Two rules are enforced rather than trusted, because they are claims about specific hex
values:

- Contrast floors (≥4.5:1 body, ≥3:1 large/icons) in **both** themes — these screens are
  read outdoors at 3,000 m in snow glare. `scripts/check-contrast.py` asserts 24 rules.
- Label colour on a filled colour is per-colour, not per-theme. Use `onPrimary`/`onDanger`
  where they exist, `readableOn()` where the colour is chosen at runtime. White is never
  hard-coded: in dark, `primary` and `danger` both lighten, and white on them is 2.77:1
  and 3.46:1.

`textFaint` is below the body floor by design — decorative and disabled text only.

**Generated files — do not hand-edit.** `src/lib/database.types.ts` (`npm run db:types`),
`src/components/icon.tsx` (`gen-icons.py`), and the geo seeds `002`/`003`
(`gen-geo-seed.py`, `geocode-villages.py`).

## Conventions that are easy to get wrong

- **Custom fonts need the family, not the weight.** React Native does not synthesise weight
  for a bundled face, so `fontWeight: '600'` over a Regular family gives Regular on Android
  and fake-bold on web. Each `type` step names its real DM Sans face; a local override must
  set `fontFamily` too.
- **Expo draws edge-to-edge since SDK 54, and Android 15 enforces it.** The window no
  longer resizes for the keyboard, and the system bars sit *on* the content. `Screen`
  handles three things — a top safe-area inset, `behavior="padding"` on every platform,
  and an opaque band painted behind the status bar so scrolling content disappears under
  it instead of colliding with the clock. Android 15 no longer allows a solid status-bar
  colour, which is why the app draws its own. Anything bypassing `Screen` must do the same.
- **The bottom inset has exactly one payer per screen.** `Screen` pays it on the
  scrolling content, so the last row of a list is not under the back/home/recents
  buttons — the village picker's final villages were, unreachable, until
  2026-10-21. Two things below a screen already pay it and must suppress it: the
  component's own `footer`, and the tab bar, which announces itself through
  `BottomChromeProvider` in `(tabs)/_layout.tsx`. Paying twice is not harmless; it leaves
  a navigation bar's worth of dead space above the tabs. Note also that
  `contentContainerStyle` is a ScrollView prop — a `View` ignores it silently, which is
  how `scroll={false}` lost both insets.
- **A navigator's own chrome pays its own insets.** The tab bar is not inside `Screen`,
  so it got none: its labels ended at y=1544 on the test device and the navigation bar
  begins at exactly y=1544, leaving them flush against the back/home/recents buttons (and
  under the pill on a gesture-nav phone). `tabBarStyle` now adds `insets.bottom` to both
  `height` and `paddingBottom` — height as well, or the padding just squeezes the icon
  and label instead of growing the bar. Verify with
  `adb shell dumpsys window windows | grep -A8 NavigationBar0` for the real frame, and
  `uiautomator dump` for where the labels actually land.
- **`I18nManager.forceRTL` is a persisted native flag, not session state.** It survives a
  force-stop, so a layout direction set once stays set until something sets it back.
  Choose Urdu, then Purgi, then relaunch, and the app comes up in a left-to-right
  language with a mirrored layout for ever — reversed tab bar, right-aligned headings,
  and `-12°` drawn as `12°-` because bidi reorders the sign. Seen on the device doing
  exactly that. `syncDirection` runs on every launch to reconcile the flag with the
  active language, and `lib/language.ts`'s `restart()` (expo-updates `reloadAsync`) makes
  it take effect without asking a villager to swipe the app away.
- **`react-native-svg` and `react-native-web` forward unknown props to the DOM.** Use
  `aria-hidden`, not `accessibilityElementsHidden`/`importantForAccessibility`.
- **Installing a dependency mid-session needs Metro's cache cleared**, or the next bundle
  fails with `Cannot read properties of undefined (reading 'get')` from
  `metro/src/node-haste/DependencyGraph.js` — which reads like a Metro bug. Stop the
  server, delete `node_modules/.cache` and `%TEMP%/metro-*`, restart.
- **Editing an already-applied migration requires `npm run db:reset`**, then
  `npm run db:types` if it changed a signature.
- **The persisted query cache hides server-side changes.** The profile query has a
  five-minute staleTime and is persisted for a week, so changing `village_id` in the
  database does not reach a running app. Clear app data rather than waiting.
- **Touch targets are ≥44pt (≥56 for emergency actions)**, baked into the primitives.
  `StatusPill` is the deliberate exception — it carries no action, and padding a status to
  44 makes it read as a button.
- **Colour is never the only signal** (spec 08.1): states pair a hue with a glyph, and
  every category is an icon *and* a word (spec 08.6, low-literacy support).
- **The app ships no fake data**, not even in a stub (spec 01.8 #4). Home shows a greeting
  and tiles because those are real; the design's weather badges and activity feed are
  absent because no table backs them.
- `edge_runtime` is disabled in `supabase/config.toml`: there are no edge functions, and
  the container segfaults on this host, aborting the whole `supabase start`.

## Open issues

- **`set_my_village` validates `panchayat.parent_id = village`, which is backwards.** A
  panchayat contains villages. It is dormant — nothing passes a panchayat and none are
  seeded — but `panchayat_admin` scoping cannot work until a real panchayat→village source
  exists. Do not infer the mapping from row adjacency.
- **Hosted auth settings are verified through `/auth/v1/settings`**, which needs only the
  publishable key and is the fast way to tell a real provider failure from a
  configuration one. As of 2026-12-24 it reports `email: true`, `google: true`,
  `mailer_autoconfirm: **false**` — confirmation is now required, changed in the
  dashboard on 2026-12-24. Sign-up therefore withholds the session until the address is
  confirmed, which is what `(auth)/verify.tsx` is for.

  **The codes need a template edit that has not been made yet.** `verifyOtp` reads the
  same one-time token whether the mail presents it as `{{ .ConfirmationURL }}` or
  `{{ .Token }}`, and the stock templates carry only the URL — so the screens ask for six
  digits that are not in the email. `docs/turning-on-email-codes.md` is the five-minute
  fix, in the user's own words. Until it is done, the only working sign-up is Google.

  A link is not an acceptable substitute here rather than merely a worse one: it opens
  Chrome, authenticates there, and leaves the app behind it signed out with no route
  back — the same dead end `digilocker-callback` produced, for the same reason. Getting there was not obvious: the hosted Google
  form will not save with the toggle on unless a client secret is supplied, even though
  the ID-token flow never uses one; and the "Confirm email" switch sits inside the
  expanded Email provider card, between "Enable email provider" and "Secure email
  change", where it is easy to miss.

```bash
curl -s "https://oibfmuwjzzbqtybwafxa.supabase.co/auth/v1/settings" -H "apikey: $EXPO_PUBLIC_SUPABASE_ANON_KEY"
```
- **Google sign-in works locally** (verified on device 2026-10-19: a `google` identity reaches
  `auth.identities` and the gate routes the new account to the picker). Firebase project
  `bespa-b215b` provisioned the clients; Firebase Auth itself is unused. The library is
  given the **web** client id — that is the ID token's audience and what Supabase
  verifies — while the Android client only makes Google willing to issue the token. The
  client secret in `config.toml` is a placeholder: a secret authenticates the web redirect
  exchange, which this flow never performs. `.preview` and production each need their own
  Firebase Android app and SHA-1, and production needs the Play App Signing fingerprint.
- **Phone-OTP is intended as the primary sign-in** but needs an SMS provider and India DLT
  registration, neither of which exists. Email/password is the working path. The flow can
  be built and tested locally with `[auth.sms.test_otp]`, a fixed phone→code map.
  Meanwhile profile edit **saves a number unverified**, against spec 03.6 — it is what the
  privacy step's phone setting is about, and half the Phase 0 exit criterion. It is
  labelled "Not verified" everywhere it appears, a trigger clears the flag on any change,
  and `is_phone_verified()` still refuses everything it gates.
- **Sentry is OFF in a development build**, by `enabled: !__DEV__ || debug` — and
  `__DEV__` is true whenever the app is attached to Metro. So a dev build reports nothing
  unless `EXPO_PUBLIC_SENTRY_DEBUG=1` is set, which also turns on the SDK's own logging.
  That is deliberate (a dev crash is already on the console, and sending it spends the
  free tier on noise) but it means **the first build that actually reports anything is
  `preview`**, where `__DEV__` is false.
  Build `bd613aba` (2026-10-20, commit 78b4841) is the first dev client containing the
  native SDK; before it, logcat said `RNSentry module not found` / `Native Sentry SDK is
  disabled`, so Java/Kotlin crashes and ANRs went unreported while JS errors did not.
  `tracesSampleRate: 0` is confirmed working from the discard lines.
- **Sentry's remaining setup.** DSN, `SENTRY_ORG=najafi-cm` and `SENTRY_PROJECT=bespa`
  are in `.env`, so the config plugin is active locally. `SENTRY_AUTH_TOKEN` is in
  `.env.local` and on EAS for all three environments. Source-map upload is **verified**:
  preview build `95bf076f` logged "Uploading sourcemaps for release
  com.bespa.app.preview@0.1.0+1", "Uploaded files to Sentry", and a Source Map Upload
  Report naming `index.android.bundle` with its debug id — and the "Sentry native
  configuration is missing" warning that spoiled `a29955ed` is gone. Note that
  `env:create` attaches the variable only to the environments picked at the prompt; a
  variable can be extended to the others afterwards with `eas env:update
  --variable-name X --variable-environment development --environment development
  --environment preview --environment production`, which never exposes the value.
  `npx expo install --check` reports `@sentry/react-native@8.31.0` as wrong and wants
  `~7.11.0`. **Do not downgrade.** Expo's `bundledNativeModules.json` lags; 8.25 is the
  release that fixed silently dropped spans on React Native >= 0.86, which is this
  project.
