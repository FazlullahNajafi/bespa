-- pgTAP: no table hands a villager a privilege nobody granted it.
--
-- The companion to `function_grants.test.sql`, and the same trap one layer down.
-- Supabase's default privileges grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES and
-- TRIGGER on every new table in `public` to `anon` and `authenticated`, explicitly. A
-- migration that grants `select` and stops is therefore not describing what the table
-- permits — it is adding one privilege to six it never asked for.
--
-- Written as a sweep rather than a list, because the failure mode is a *new* table. The
-- next one added without a revoke fails here, in CI, rather than quietly in a village.
--
-- Run: npm run db:test

begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

set search_path = public, extensions;

-- ---------------------------------------------------------------------------
-- TRUNCATE, which is the one RLS cannot help with
-- ---------------------------------------------------------------------------

-- Every other privilege here is filtered by a policy: an INSERT with no policy is
-- refused, an UPDATE or DELETE with no policy matches no rows. TRUNCATE is not
-- row-level at all — no policy sees it, and the grant is the only thing in the way.
-- Nothing in PostgREST issues one today, which makes this latent rather than open; a
-- boundary that holds only because the HTTP layer has no verb for it is not a boundary.
select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and has_table_privilege('anon', c.oid, 'TRUNCATE')),
  '',
  'no table in public lets anon truncate it');

select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and has_table_privilege('authenticated', c.oid, 'TRUNCATE')),
  '',
  'nor a signed-in one — a villager never empties a table');

-- ---------------------------------------------------------------------------
-- Rows are created by security-definer functions, never by the client
-- ---------------------------------------------------------------------------

-- `architecture.md`: "No table grants `insert`: rows are created by security-definer
-- functions." That sentence was true of what the migrations wrote and false of what the
-- database did.
select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and has_table_privilege('authenticated', c.oid, 'INSERT')),
  '',
  'no table in public is insertable by the client');

select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and has_table_privilege('anon', c.oid, 'INSERT')),
  '',
  'and anon less so');

-- ---------------------------------------------------------------------------
-- What a signed-in person may change is small, and named
-- ---------------------------------------------------------------------------

-- A table-wide UPDATE grant is how `update profiles set roles = '{super_admin}'` was
-- live until 20261019120000: the row was still the caller's own, so the policy was
-- satisfied, and only a column grant said otherwise. Table-wide UPDATE is therefore the
-- shape of that bug, whatever table it appears on.
select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and has_table_privilege('authenticated', c.oid, 'UPDATE')),
  '',
  'no table is updatable column-blind — an UPDATE grant has to name its columns');

-- Deleting is rarer still: your own device registration, and nothing else. A row that
-- another person can see is not a row they may remove.
select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and has_table_privilege('authenticated', c.oid, 'DELETE')),
  'devices',
  'and the only thing a person may delete is their own device');

select * from finish();
rollback;
