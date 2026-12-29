-- pgTAP: the first write path geography has ever had.
--
-- `geo_units` is seeded from LGD codes and the Kargil revenue spreadsheet and has never
-- granted UPDATE to anybody. 20261229140000 opens one door into it so the Urdu names
-- can be reviewed in the admin panel, and this file is about that door being shut to
-- everyone else.
--
-- It matters more than a name. `profiles.village_id` is the tenancy key and every
-- village-scoped policy compares against it; the picker that sets it reads these very
-- rows. Someone who could rewrite `name_ur` could not change which village a row IS,
-- but they could make the list say a village is something it is not, which is the same
-- outcome by a slower route.
--
-- The October escalation was not a missing check — it was a GRANT that read narrower
-- than it was. So these call as a real villager rather than asserting a line of SQL.
--
-- Run: npm run db:test

begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

set search_path = public, extensions;

insert into auth.users (id, email, instance_id, aud, role)
values ('00000000-0000-0000-0000-0000000000b1', 'namesboss@test.invalid',
        '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000000b2', 'namesvillager@test.invalid',
        '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

update profiles set roles = '{member,super_admin}'::user_role[]
 where id = '00000000-0000-0000-0000-0000000000b1';

create temporary table target as
  select id, name_en, name_ur from geo_units where type = 'village' order by path limit 1;
grant select on target to authenticated;

-- ---------------------------------------------------------------------------
-- A villager is refused, and cannot reach around the function either
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';

select throws_ok('select admin_list_geo_names()', 'PT403',
  'not a super administrator', 'a villager cannot list the names');

select throws_ok(
  format($$select admin_set_geo_name(%L::uuid, 'whatever')$$, (select id from target)),
  'PT403', 'not a super administrator', 'a villager cannot rename a village');

-- The GRANT, not the policy. A definer function that checked nothing would still be
-- refused here if the table were properly closed, and that is worth knowing separately.
select throws_ok(
  format($$update geo_units set name_ur = 'x' where id = %L$$, (select id from target)),
  '42501', null, 'geo_units grants UPDATE to nobody, function or not');

select is((select name_ur from geo_units where id = (select id from target)),
          (select name_ur from target),
          'and the name is exactly as it was');

-- ---------------------------------------------------------------------------
-- The super administrator can do the job
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

select ok((select count(*) from admin_list_geo_names()) > 0,
  'a super administrator sees the list');

select is(admin_set_geo_name((select id from target), 'آزمائش'), true,
  'and can set an Urdu name');

select is((select name_ur from geo_units where id = (select id from target)), 'آزمائش',
  'which lands on the row');

-- Blank clears rather than storing an empty string: "not yet reviewed" has to stay one
-- state. Two would mean the panel's count of what is left could never be trusted.
select is(admin_set_geo_name((select id from target), '   '), true,
  'a blank is accepted');

select is((select name_ur from geo_units where id = (select id from target)), null,
  'and clears the name rather than storing whitespace');

select * from finish();
rollback;
