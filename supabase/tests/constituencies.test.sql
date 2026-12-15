-- pgTAP: the electoral tables, and who may touch them (spec 03.3).
--
-- Two claims carry this file.
--
-- **Nobody writes these from the app.** Election results are published facts; a
-- correction arrives as a migration carrying its evidence, exactly as geography does.
-- There is no insert or update grant anywhere, so a screen that tried would get
-- "permission denied" rather than quietly rewriting who holds a seat.
--
-- **`my_constituency` tells you about your seat and no one else's.** It is security
-- definer and reads `profiles`, which is the shape of function that leaks a neighbour's
-- row by accident, so the two drivers here sit in different seats and each is asked what
-- they see.
--
-- Run: npm run db:test

begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

set search_path = public, extensions;

create or replace function tests_become(uid uuid) returns void
language plpgsql as $$
begin
  execute format('set local role authenticated');
  execute format('set local request.jwt.claims = %L',
                 json_build_object('sub', uid, 'role', 'authenticated')::text);
end $$;

-- ---------------------------------------------------------------------------
-- Two residents, in two different seats, from the real seeded data
-- ---------------------------------------------------------------------------

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'minjee@example.test', '{"full_name":"Minjee Resident"}'),
  ('00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'elsewhere@example.test', '{"full_name":"Other Resident"}');

update profiles set village_id = (
  select cv.geo_unit_id from constituency_villages cv
    join constituencies c on c.id = cv.constituency_id
   where c.council = 'LAHDC Kargil' and c.number = 5
   order by cv.geo_unit_id limit 1)
 where id = '00000000-0000-0000-0000-00000000c001';

update profiles set village_id = (
  select cv.geo_unit_id from constituency_villages cv
    join constituencies c on c.id = cv.constituency_id
   where c.council = 'LAHDC Kargil' and c.number = 6
   order by cv.geo_unit_id limit 1)
 where id = '00000000-0000-0000-0000-00000000c002';

-- ---------------------------------------------------------------------------
-- The seed is the published result, including its holes
-- ---------------------------------------------------------------------------

select is((select count(*)::int from constituencies where council = 'LAHDC Kargil'),
          21, 'twenty-one seats on the Kargil council');

select is((select count(*)::int from constituencies
            where council = 'LAHDC Kargil' and councillor_name is not null),
          18, 'eighteen of them have a member — three drew no nomination in 2026');

select is((select count(*)::int from constituencies
            where council = 'LAHDC Kargil' and reserved_for_women),
          7, 'seven are reserved for women');

-- A party with nobody holding it would be a seat held by a party rather than a person.
select is((select count(*)::int from constituencies
            where councillor_party is not null and councillor_name is null),
          0, 'no seat records a party without a member');

-- ---------------------------------------------------------------------------
-- Your seat, and only yours
-- ---------------------------------------------------------------------------

select tests_become('00000000-0000-0000-0000-00000000c001');

select is((select count(*)::int from my_constituency()),
          1, 'a resident of a mapped village is told their seat');

select is((select number from my_constituency()), 5::smallint,
          'and it is the seat their village actually votes in');

select is((select councillor_name from my_constituency()), 'Ghulam Mehdi',
          'with the member who holds it');

select tests_become('00000000-0000-0000-0000-00000000c002');

select is((select number from my_constituency()), 6::smallint,
          'someone in another village is told their own seat, not the first one');

-- Seats 17 to 21 are Kargil town's municipal wards, and the town is one `geo_unit` here
-- rather than seventeen. So they map no villages, and that is the right answer rather
-- than a gap: inventing a geo unit per ward to make a join succeed would put places in
-- the village picker that nobody lives "in".
select is((select count(*)::int from constituency_villages cv
             join constituencies c on c.id = cv.constituency_id
            where c.council = 'LAHDC Kargil' and c.number >= 17),
          0, 'the town ward seats map no village, because the town is one unit');

-- ---------------------------------------------------------------------------
-- Published facts are not user-writable
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ update constituencies set councillor_name = 'Me' where number = 5 $$,
  '42501',
  null,
  'a signed-in user cannot install themselves as councillor');

select throws_ok(
  $$ insert into halqas (constituency_id, name)
     select id, 'Invented' from constituencies limit 1 $$,
  '42501',
  null,
  'nor invent a halqa');

reset role;

select ok(not has_function_privilege('anon', 'my_constituency()', 'execute'),
          'and a signed-out caller cannot ask whose seat is whose');

-- ---------------------------------------------------------------------------
-- One head per place
-- ---------------------------------------------------------------------------

-- The index is the guard: an admin promoting a new sarpanch must not have to know that
-- the old one needs standing down first, so `set_village_head` does it — and the index is
-- what makes forgetting impossible rather than merely unlikely.
select ok(
  (select indexdef from pg_indexes where indexname = 'village_contacts_one_head')
    like '%WHERE is_head%',
  'headship is exclusive per place, enforced by a partial unique index');

select * from finish();
rollback;
