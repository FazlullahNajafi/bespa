-- pgTAP: the calendar's write path and the correction it rests on (spec 05).
--
-- Two claims.
--
-- **An event is written by someone who administers the place, and nobody else.** `events`
-- grants SELECT and nothing more, so the only way a row appears is `publish_event`, and
-- the only thing standing between a villager and the village calendar is `admins_geo`.
--
-- **The offset is answerable.** It shifts a religious date for everyone under a district,
-- so every change is logged and the log is readable by anyone signed in — not only by the
-- admin who wrote it. An audit trail its author alone can read is not one.
--
-- Run: npm run db:test

begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

set search_path = public, extensions;

create or replace function tests_become(uid uuid) returns void
language plpgsql as $$
begin
  execute format('set local role authenticated');
  execute format('set local request.jwt.claims = %L',
                 json_build_object('sub', uid, 'role', 'authenticated')::text);
end $$;

-- ---------------------------------------------------------------------------
-- A village, its admin, and a resident who administers nothing
-- ---------------------------------------------------------------------------

insert into geo_units (id, type, parent_id, slug, name_en)
select '00000000-0000-0000-0000-00000000ca00', 'village', b.id, 'calvillage', 'Cal Village'
  from geo_units b where b.path = 'ladakh.kargil.kargil'::ltree;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-00000000ca01', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'caladmin@example.test', '{"full_name":"Cal Admin"}'),
  ('00000000-0000-0000-0000-00000000ca02', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'calresident@example.test', '{"full_name":"Cal Resident"}');

update profiles set village_id = '00000000-0000-0000-0000-00000000ca00'
 where id in ('00000000-0000-0000-0000-00000000ca01',
              '00000000-0000-0000-0000-00000000ca02');

insert into admin_grants (user_id, geo_unit_id, role)
values ('00000000-0000-0000-0000-00000000ca01',
        '00000000-0000-0000-0000-00000000ca00', 'panchayat_admin');

-- ---------------------------------------------------------------------------
-- Writing
-- ---------------------------------------------------------------------------

select tests_become('00000000-0000-0000-0000-00000000ca02');

select throws_ok(
  $$ select publish_event('00000000-0000-0000-0000-00000000ca00', 'Mine now',
       '2027-01-10'::date, 'civic_local'::event_category) $$,
  '42501', 'not_permitted',
  'a villager cannot put anything on the village calendar');

select tests_become('00000000-0000-0000-0000-00000000ca01');

select lives_ok(
  $$ select publish_event('00000000-0000-0000-0000-00000000ca00', 'Panchayat meeting',
       '2027-01-10'::date, 'civic_local'::event_category) $$,
  'the village admin can');

-- "Ends when it starts" and "lasts one day" are the same fact. Keeping one of them means
-- the screen never has to work out which it is looking at.
select is(
  (select ends_on from events where title = 'Panchayat meeting'),
  null,
  'a single-day event stores no end date, even when one equal to the start is passed');

select lives_ok(
  $$ select publish_event('00000000-0000-0000-0000-00000000ca00', 'Muharram',
       '2027-06-28'::date, 'religious_islamic'::event_category,
       'Procession from the imambargah', '2027-06-30'::date, true) $$,
  'and a festival that runs three days and moves with the Hijri year');

select is(
  (select ends_on from events where title = 'Muharram'),
  '2027-06-30'::date,
  'whose end date is kept, because it differs from its start');

select is(
  (select follows_hijri from events where title = 'Muharram'),
  true,
  'and which records that next year it moves by eleven days rather than by a typo');

-- The table constraint would catch this, but a constraint violation reaches the client as
-- a SQLSTATE with no copy and surfaces as "something went wrong".
select throws_ok(
  $$ select publish_event('00000000-0000-0000-0000-00000000ca00', 'Backwards',
       '2027-02-10'::date, 'civic_local'::event_category, null, '2027-02-01'::date) $$,
  '22023', null,
  'an event cannot end before it starts');

-- ---------------------------------------------------------------------------
-- Reading, and the boundary round it
-- ---------------------------------------------------------------------------

select tests_become('00000000-0000-0000-0000-00000000ca02');

select is(
  (select count(*)::int from events),
  2,
  'a villager sees their own village''s calendar');

select throws_ok(
  $$ delete from events $$,
  '42501', null,
  'but cannot delete from it');

select throws_ok(
  $$ select withdraw_event((select id from events limit 1)) $$,
  '42501', 'not_permitted',
  'nor withdraw an event through the function');

select tests_become('00000000-0000-0000-0000-00000000ca01');
select lives_ok(
  $$ select withdraw_event((select id from events where title = 'Panchayat meeting')) $$,
  'the admin who put it there can take it back');

-- ---------------------------------------------------------------------------
-- The correction
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select set_hijri_offset('00000000-0000-0000-0000-00000000ca00', 3::smallint) $$,
  '22023', null,
  'an offset beyond two days is refused — that is a different calendar, not a correction');

select lives_ok(
  $$ select set_hijri_offset('00000000-0000-0000-0000-00000000ca00', (-1)::smallint,
       'Moon sighted on the Thursday') $$,
  'a correction within range is accepted');

select is(
  (select offset_days from my_hijri_offset() as offset_days),
  (-1)::smallint,
  'and it is what the caller''s village is told');

-- Appended, never updated: the current value says what the date is, the log says who
-- decided it, which is the question actually asked afterwards.
select tests_become('00000000-0000-0000-0000-00000000ca02');
select is(
  (select set_by_name from hijri_offset_history('00000000-0000-0000-0000-00000000ca00') limit 1),
  'Cal Admin',
  'and a villager can see who set it, not only the admin who did');

select * from finish();
rollback;
