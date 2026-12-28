-- pgTAP: the translation layer.
--
-- Two things are being guarded. One is the usual: a new write path, so an ordinary
-- villager must not reach it. The other is particular to this table — a translation
-- with a dropped placeholder renders "seats available" with no number, and the whole
-- reason `translation_keys` exists is so the database can refuse that. A check that
-- lives only in the browser is one an RPC call walks straight past.
--
-- Run: npm run db:test

begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

set search_path = public, extensions;

insert into auth.users (id, email, instance_id, aud, role)
values ('00000000-0000-0000-0000-0000000000b1', 'boss2@test.invalid',
        '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000000b2', 'villager2@test.invalid',
        '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

update profiles set roles = '{member,super_admin}'::user_role[]
 where id = '00000000-0000-0000-0000-0000000000b1';

insert into translation_keys (key, english, note, placeholders) values
  ('test.plain', 'Seats', 'a column heading', '{}'),
  ('test.counted', '{{count}} seats available', 'on the board', '{count}');

-- ---------------------------------------------------------------------------
-- A villager reads the words, and changes none of them
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';

-- Reading is the point: the app fetches this on every launch as an ordinary user.
select lives_ok('select count(*) from translations',
  'a villager may read the translation layer — the app runs as one');
select lives_ok('select count(*) from translation_keys',
  'and the key mirror alongside it');

select throws_ok($$select admin_list_translations('ur')$$, 'PT403',
  'not a super administrator', 'a villager cannot list the dashboard');
select throws_ok($$select admin_translation_progress()$$, 'PT403',
  'not a super administrator', 'nor read progress');
select throws_ok($$select admin_set_translation('test.plain', 'ur', 'nishist')$$, 'PT403',
  'not a super administrator', 'nor change a word of the app');

select throws_ok($$insert into translations (key, locale, text) values ('test.plain','ur','x')$$,
  '42501', NULL, 'the table itself refuses a direct insert');
select throws_ok($$insert into translation_keys (key, english) values ('test.x','X')$$,
  '42501', NULL, 'and so does the key mirror');

-- The sync function is the secret key's alone: its caller is a script, never a session.
select ok(not has_function_privilege('authenticated', 'sync_translation_keys(jsonb)', 'execute'),
  'sync_translation_keys is closed to a signed-in user');
select ok(not has_function_privilege('anon', 'sync_translation_keys(jsonb)', 'execute'),
  'and to anon, which is the key inside the APK');

-- ---------------------------------------------------------------------------
-- The administrator, and the placeholder rule
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

select ok((select admin_set_translation('test.plain', 'ur', 'Nishist')),
  'a phrase with no placeholder saves');

select is((select text from translations where key = 'test.plain' and locale = 'ur'),
  'Nishist', 'and is readable back');

select is((select updated_by from translations where key = 'test.plain' and locale = 'ur'),
  '00000000-0000-0000-0000-0000000000b1'::uuid,
  'stamped with who wrote it, from auth.uid() and not from an argument');

-- The one that matters.
select throws_ok($$select admin_set_translation('test.counted', 'ur', 'nishist dastyab')$$,
  'PT422', NULL, 'a translation that drops {{count}} is refused');

select is((select count(*) from translations where key = 'test.counted')::int, 0,
  'and nothing was written while trying');

select ok((select admin_set_translation('test.counted', 'ur', '{{count}} nishist dastyab')),
  'the same phrase with the placeholder saves');

-- Blank clears rather than storing "", which would be a blank label on a screen.
select ok(not (select admin_set_translation('test.plain', 'ur', '   ')),
  'blank reports that it cleared rather than saved');
select is((select count(*) from translations where key = 'test.plain' and locale = 'ur')::int, 0,
  'and the row is gone, so the app falls back to the bundled string');

-- English is the source and is not a translation.
select throws_ok($$select admin_set_translation('test.plain', 'en', 'Seats')$$,
  '23514', NULL, 'English cannot be written as a translation');

rollback;
