-- Take back the table privileges Supabase hands out by default.
--
-- `20261118060000` found this for functions: `revoke execute ... from public` leaves
-- `anon` untouched, because Supabase's default privileges grant EXECUTE to `anon`,
-- `authenticated` and `service_role` *explicitly*. The same is true of tables, and it is
-- worse there, because this repo's whole discipline is written as though it were not.
-- `architecture.md` says "No table grants `insert`: rows are created by security-definer
-- functions", and every migration here grants `select` and then stops. On the Postgres
-- image CI runs, all thirty tables in `public` in fact grant INSERT, UPDATE, DELETE,
-- TRUNCATE, REFERENCES and TRIGGER to both `anon` and `authenticated`.
--
-- What saved us is RLS, which no table is missing: an INSERT with no policy is refused,
-- and an UPDATE or DELETE with no policy matches no rows. So nothing was writable that
-- should not have been, and `profiles` was never exposed — `20261019120000` revokes
-- there by name, which is why its column grants still hold on the newer image.
--
-- Two things were wrong anyway.
--
-- **TRUNCATE is not row-level.** No policy filters it; the privilege is the only thing in
-- the way. Nothing in PostgREST issues one today, so this was latent rather than open —
-- but "safe because the HTTP layer happens to have no verb for it" is not a security
-- boundary, and `anon` is the key inside the APK.
--
-- **And the tests were passing for the wrong reason.** `supabase/tests` asserts `42501`
-- on a write a user should not be able to make. With the grant present, an UPDATE that
-- matches no rows raises nothing at all, so `constituencies.test.sql` and
-- `calendar.test.sql` failed on CI while passing here — the only visible symptom of any
-- of this, and the reason CI had been red since 2026-12-15.
--
-- So: revoke the lot, then grant back by name exactly what the migrations meant to
-- grant. The list below is every deliberate write privilege in this repo; if it is
-- short, that is the design. SELECT is untouched and stays table-wide — a column-level
-- SELECT grant makes `select *` fail outright, which through PostgREST is a trap.

revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public
  from anon, authenticated;

-- Future tables, so this does not have to be found twice. It binds only objects created
-- by `postgres`, which is what runs migrations, and it is belt to the braces of
-- `supabase/tests/table_grants.test.sql` — that file is what actually fails when a new
-- table arrives carrying privileges nobody asked for.
alter default privileges for role postgres in schema public
  revoke insert, update, delete, truncate, references, trigger on tables
  from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Back, by name: the whole user-writable surface of the app
-- ---------------------------------------------------------------------------

-- A policy constrains the row; only a GRANT constrains the column. These are the columns
-- a person may change about themselves — and `roles`, `village_id` and `phone_verified`
-- are deliberately not among them (20261019120000).
grant update (full_name, avatar_path, occupation, bio) on profiles to authenticated;
grant update (avatar_preset) on profiles to authenticated;
grant update (phone) on profile_private to authenticated;
grant update (show_phone, show_avatar, show_occupation, in_directory)
  on privacy_settings to authenticated;

-- Marking your own notification read.
grant update (read_at) on notifications to authenticated;

-- An admin editing a notice they published. `published_by` and `source` are not listed,
-- so nothing edited here can promote itself to a government notice.
grant update (title, body, category, is_pinned, expires_at) on notices to authenticated;

-- Forgetting your own device, which is how a shared handset stops receiving someone
-- else's notifications.
grant delete on devices to authenticated;
