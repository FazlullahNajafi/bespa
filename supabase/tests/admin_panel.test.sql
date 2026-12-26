-- pgTAP: the admin panel opens the first write path to `admin_grants`, so the refusals
-- are what this file is about.
--
-- `admin_grants` is the privilege table. Before 20261226120000 it had one policy,
-- `user_id = auth.uid()`, and no write policy at all — making an admin was a statement
-- run by hand precisely because a screen would be a new way in. The way in now exists,
-- so each of these asserts that it is shut to everyone but a super administrator.
--
-- The October escalation was not a missing check; it was a GRANT that read narrower
-- than it was. So this tests the behaviour of a real ordinary caller, not the presence
-- of a line of SQL.
--
-- Run: npm run db:test

begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

set search_path = public, extensions;

-- Two villagers and a super administrator, built here rather than assumed from seeds.
insert into auth.users (id, email, instance_id, aud, role)
values ('00000000-0000-0000-0000-0000000000a1', 'boss@test.invalid',
        '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000000a2', 'villager@test.invalid',
        '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000000a3', 'sarpanch@test.invalid',
        '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

update profiles set roles = '{member,super_admin}'::user_role[]
 where id = '00000000-0000-0000-0000-0000000000a1';
update profiles set full_name = 'Test Sarpanch'
 where id = '00000000-0000-0000-0000-0000000000a3';

-- A unit to grant over: whatever village the seeds give us.
create temporary table pick as
  select id from geo_units where type = 'village' order by path limit 1;
-- The role switches below, and a temp table made as postgres is not readable by
-- `authenticated` without this.
grant select on pick to authenticated;

-- ---------------------------------------------------------------------------
-- An ordinary signed-in villager is refused by every one of them
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';

select throws_ok('select admin_overview()', 'PT403',
  'not a super administrator', 'a villager cannot read the overview');

select throws_ok('select admin_list_grants()', 'PT403',
  'not a super administrator', 'a villager cannot list who administers what');

select throws_ok($$select admin_find_people('naj')$$, 'PT403',
  'not a super administrator', 'a villager cannot search people, or see an email');

select throws_ok('select admin_list_units()', 'PT403',
  'not a super administrator', 'a villager cannot list the units');

select throws_ok('select admin_pending_queue()', 'PT403',
  'not a super administrator', 'a villager cannot read the moderation queue');

-- The one that matters: a villager cannot make themselves an administrator.
select throws_ok(
  format($$select admin_grant_role('00000000-0000-0000-0000-0000000000a2'::uuid, %L::uuid, 'panchayat_admin'::user_role)$$,
         (select id from pick)),
  'PT403', 'not a super administrator', 'a villager cannot grant themselves a village');

select is((select count(*) from admin_grants
            where user_id = '00000000-0000-0000-0000-0000000000a2')::int, 0,
  'and nothing was written while trying');

-- Nor through the table, which keeps no write policy at all.
select throws_ok(
  format($$insert into admin_grants (user_id, geo_unit_id, role) values ('00000000-0000-0000-0000-0000000000a2', %L, 'panchayat_admin')$$,
         (select id from pick)),
  '42501', NULL, 'the table itself still refuses a direct insert');

-- ---------------------------------------------------------------------------
-- The super administrator can do the job
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select lives_ok('select admin_overview()', 'the overview answers a super administrator');
select lives_ok('select admin_list_units()', 'so does the unit list');

select is((select count(*) from admin_find_people('Test Sarpanch'))::int, 1,
  'the search finds a person by name');

select isnt((select email from admin_find_people('Test Sarpanch') limit 1), NULL,
  'and returns the email, which is how two people of one name are told apart');

-- An empty search would walk the whole user table, so it is refused rather than allowed
-- to return everybody.
select throws_ok($$select admin_find_people('  ')$$, 'PT422', NULL,
  'an empty search is refused rather than listing every user');

create temporary table made as
  select admin_grant_role('00000000-0000-0000-0000-0000000000a3'::uuid,
                          (select id from pick), 'panchayat_admin'::user_role,
                          'elected 2026') as id;

select isnt((select id from made), NULL, 'the grant is made');

-- Clicking twice is not a failure.
select is((select admin_grant_role('00000000-0000-0000-0000-0000000000a3'::uuid,
                                   (select id from pick), 'panchayat_admin'::user_role)),
          (select id from made),
  'granting the same thing again returns the same row rather than erroring');

select ok((select admin_revoke_grant((select id from made))),
  'and it can be taken back');

rollback;
