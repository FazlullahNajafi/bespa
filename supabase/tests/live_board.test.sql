-- pgTAP: the short-distance live board (spec 04.4).
--
-- Two claims carry this file.
--
-- **Expiry is the design.** Spec 04.4: "Auto-expiry is essential — a stale board is
-- worse than no board." A board that still shows a van which left an hour ago sends
-- somebody to an empty stand, and they do not come back. So the tests push a row past
-- its expiry and check the board drops it, with nothing having swept.
--
-- **A driver's personal number must not reach the board.** `live_board()` is security
-- definer and reads past RLS, which makes it exactly the kind of function that leaks a
-- phone number by accident. It returns the number typed when going live and never
-- `profile_private.phone`.
--
-- Run: npm run db:test

begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

set search_path = public, extensions;

insert into geo_units (id, type, parent_id, slug, name_en)
select '00000000-0000-0000-0000-0000000e1100'::uuid, 'village', b.id, 'livevillage_one', 'Live Village One'
  from geo_units b where b.path = 'ladakh.kargil.kargil'::ltree;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-0000000e1101', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'vandriver@example.test', '{"full_name":"Van Driver"}'),
  ('00000000-0000-0000-0000-0000000e1102', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'walker@example.test', '{"full_name":"Walker"}'),
  ('00000000-0000-0000-0000-0000000e1103', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'bystander2@example.test', '{"full_name":"Bystander"}');

update profiles set village_id = '00000000-0000-0000-0000-0000000e1100'
 where id in ('00000000-0000-0000-0000-0000000e1101',
              '00000000-0000-0000-0000-0000000e1102',
              '00000000-0000-0000-0000-0000000e1103');

-- A personal number on the driver's private row. Nothing on the board may ever show it.
update profile_private set phone = '+919000000001'
 where user_id = '00000000-0000-0000-0000-0000000e1101';

create or replace function tests_become(uid uuid) returns void
language plpgsql as $$
begin
  execute format('set local role authenticated');
  execute format('set local request.jwt.claims = %L', json_build_object('sub', uid, 'role', 'authenticated')::text);
end $$;

-- ---------------------------------------------------------------------------
-- Going live
-- ---------------------------------------------------------------------------
select tests_become('00000000-0000-0000-0000-0000000e1101');

select save_vehicle('eeco', 6::smallint, 'JK07 5555');

select throws_ok(
  $$ select go_live((select id from vehicles limit 1), 'Kargil', 'Baroo', 4::smallint) $$,
  'PT403',
  null,
  'an unverified driver cannot go live either (spec 04.5)');

reset role;
insert into driver_documents (user_id, kind, storage_path, status, reviewed_by, reviewed_at)
values ('00000000-0000-0000-0000-0000000e1101', 'licence',
        '00000000-0000-0000-0000-0000000e1101/licence/a.jpg', 'approved',
        '00000000-0000-0000-0000-0000000e1101', now());
select tests_become('00000000-0000-0000-0000-0000000e1101');

select throws_ok(
  $$ select go_live((select id from vehicles limit 1), 'Kargil', 'Baroo', 9::smallint) $$,
  '22023',
  null,
  'a driver cannot offer more seats than the van has');

select throws_ok(
  $$ select go_live((select id from vehicles limit 1), 'Kargil', 'kargil', 4::smallint) $$,
  '23514',
  null,
  'nor a van going where it already is');

select lives_ok(
  $$ select go_live((select id from vehicles limit 1), 'Kargil', 'Baroo', 4::smallint,
       20, 'Main stand', '+919419111111') $$,
  'a driver can go live');

select is(
  (select count(*)::int from live_board()),
  1,
  'and appears on the board');

select is(
  (select seats_free from live_board()),
  4::smallint,
  'with the seats they said');

-- Going live again replaces rather than stacking.
select go_live((select id from vehicles limit 1), 'Kargil', 'Baroo', 3::smallint, 20, 'Main stand');

select is(
  (select count(*)::int from live_board()),
  1,
  'tapping Go live twice corrects the first entry rather than putting two vans on the '
  'board that do not exist');

select is(
  (select seats_free from live_board()),
  3::smallint,
  'and the newer count is the one shown');

-- ---------------------------------------------------------------------------
-- Changing the count while live
--
-- `go_live` refuses more seats than the van has, so `set_live_seats` must too — it is
-- the only way the number changes afterwards, and a rule that holds until the first
-- adjustment does not hold. Both ends clamp rather than raise: the caller is a stepper,
-- and there is no wrong number to report back to one, only a limit to stop at.
-- ---------------------------------------------------------------------------

select set_live_seats((select id from live_board()), 9::smallint);
select is(
  (select seats_free from live_board()),
  6::smallint,
  'a count above the van capacity is clamped to it, not published');

select set_live_seats((select id from live_board()), (-2)::smallint);
select is(
  (select seats_free from live_board()),
  0::smallint,
  'and below zero is clamped to zero — a full van, which the board shows as full');

select tests_become('00000000-0000-0000-0000-0000000e1103');
select throws_ok(
  $$ select set_live_seats((select id from live_board()), 4::smallint) $$,
  '42501',
  null,
  'a stranger cannot change the seats showing on someone else''s van');

-- Back to where the rest of this file expects it.
select tests_become('00000000-0000-0000-0000-0000000e1101');
select set_live_seats((select id from live_board()), 3::smallint);

-- ---------------------------------------------------------------------------
-- The number on the board is the published one, never the profile's
-- ---------------------------------------------------------------------------
select tests_become('00000000-0000-0000-0000-0000000e1102');

select is(
  (select contact from live_board()),
  null,
  'a driver who typed no number publishes none — the board does not fall back to the '
  'personal number on their profile');

select tests_become('00000000-0000-0000-0000-0000000e1101');
select go_live((select id from vehicles limit 1), 'Kargil', 'Baroo', 3::smallint,
  20, 'Main stand', '+919419111111');

select tests_become('00000000-0000-0000-0000-0000000e1102');
select is(
  (select contact from live_board()),
  '+919419111111',
  'and the number they did type is the one shown');

-- ---------------------------------------------------------------------------
-- Claiming — a courtesy, not a booking
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select claim_live_seat((select id from live_board()), 'By the bridge') $$,
  'a passenger can say they are coming');

select is(
  (select claimed from live_board()),
  1,
  'the board subtracts it from what is showing');

select is(
  (select seats_free from live_board()),
  3::smallint,
  'while the number the driver typed is left alone — a claim is not a booking');

select lives_ok(
  $$ select claim_live_seat((select id from live_board()), 'By the shop') $$,
  'tapping again extends rather than failing — someone still walking is still coming');

select is(
  (select claimed from live_board()),
  1,
  'and does not count twice');

-- ---------------------------------------------------------------------------
-- A claim is a party, not a person
-- ---------------------------------------------------------------------------
--
-- Four cousins walking to the stand together are one tap and four seats. Counting
-- rows instead of people told the driver one was coming, which is wrong in the
-- direction that leaves somebody standing there.

select tests_become('00000000-0000-0000-0000-0000000e1103');
select lives_ok(
  $$ select claim_live_seat((select id from live_board()), 'Four of us', 4::smallint) $$,
  'a second person may say how many are coming with them');

select is(
  (select claimed from live_board()),
  5,
  'and the board counts people, not claims — one alone plus a party of four is five');

select is(
  (select seats_free - claimed from live_board()),
  -2,
  'so a van showing three seats with five people coming reads as over-subscribed '
  'rather than as having room, which is the number that stops somebody being '
  'stranded');

-- Changing your mind is a second tap, not a second claim.
select lives_ok(
  $$ select claim_live_seat((select id from live_board()), 'Four of us', 2::smallint) $$,
  'a party that shrinks says so by claiming again');

select is(
  (select claimed from live_board()),
  3,
  'and the board follows it down, because the row is replaced and not added to');

-- The cap is the server's, not the screen's. Written directly, as the owner: a
-- villager cannot insert here at all (no INSERT grant — rows come from the definer
-- function), so going through `authenticated` would prove the grant and never reach
-- the constraint.
reset role;
select throws_ok(
  $$ insert into live_claims (live_id, passenger_id, people)
     values ((select id from live_rides where ended_at is null limit 1),
             '00000000-0000-0000-0000-0000000e1101', 9) $$,
  '23514',
  null,
  'a party past eight is refused by a constraint, not only by the chips on the screen');

select is(
  (select people from live_claims
    where passenger_id = '00000000-0000-0000-0000-0000000e1102'),
  1::smallint,
  'and a claim that says nothing about numbers is one person, so every row written '
  'before this column existed still means what it meant');

-- An expired claim stops counting, with nothing having swept.
reset role;
update live_claims set expires_at = now() - interval '1 minute';

select tests_become('00000000-0000-0000-0000-0000000e1102');
select is(
  (select claimed from live_board()),
  0,
  'a claim that ran out stops being subtracted, evaluated on read so no sweeper is '
  'needed');

-- ---------------------------------------------------------------------------
-- Where the van is — opt-in, fresh, and nobody else's to set
-- ---------------------------------------------------------------------------

select tests_become('00000000-0000-0000-0000-0000000e1102');
select is(
  (select lat from live_board()),
  null,
  'a van that has not shared its position says nothing, rather than showing a zero');

-- A passenger cannot put a van on the map.
select throws_ok(
  $$ select set_live_location((select id from live_board()), 34.55, 76.13) $$,
  '22023',
  null,
  'somebody else cannot say where a van is — the position is the driver''s to give');

select tests_become('00000000-0000-0000-0000-0000000e1101');
select lives_ok(
  $$ select set_live_location(
       (select id from live_rides where driver_id = auth.uid() and ended_at is null),
       34.553900, 76.131300) $$,
  'the driver can say where they are');

select tests_become('00000000-0000-0000-0000-0000000e1102');
select is(
  (select lat from live_board()),
  34.553900::numeric,
  'and the board carries it to whoever is waiting');

-- ## How sure the fix is travels with it, and a hopeless one does not travel at all

select tests_become('00000000-0000-0000-0000-0000000e1101');
select lives_ok(
  $$ select set_live_location(
       (select id from live_rides where driver_id = auth.uid() and ended_at is null),
       34.553900, 76.131300, 35) $$,
  'a fix can say how sure it is');

select tests_become('00000000-0000-0000-0000-0000000e1102');
select is(
  (select accuracy_m from live_board()),
  35::numeric,
  'and the board carries the radius, so the map can draw a circle instead of a lie');

-- The 8.2 km fix this phone actually produced. The handset knew it was a tower guess;
-- nothing asked, and the map drew it as confidently as a GPS one.
select tests_become('00000000-0000-0000-0000-0000000e1101');
select lives_ok(
  $$ select set_live_location(
       (select id from live_rides where driver_id = auth.uid() and ended_at is null),
       34.486237, 76.100645, 2000) $$,
  'a hopeless fix is not an error — the driver did nothing wrong and cannot fix it');

select tests_become('00000000-0000-0000-0000-0000000e1102');
select is(
  (select lat from live_board()),
  34.553900::numeric,
  'but it is ignored: the last position the phone was sure of still stands');

-- 300 m passed the old floor of 500 and put the van in the wrong village. The driver
-- was in Gongma Minjee; the point they reported is 299 m from Minjee's centre and
-- 1,317 m from their own. Hamlets here are a few hundred metres apart, so the floor
-- has to be below that gap or the dot answers a question it cannot answer.
select tests_become('00000000-0000-0000-0000-0000000e1101');
select lives_ok(
  $$ select set_live_location(
       (select id from live_rides where driver_id = auth.uid() and ended_at is null),
       34.485474, 76.099920, 300) $$,
  'a 300 m fix is not an error either, and the old 500 m floor would have taken it');

select tests_become('00000000-0000-0000-0000-0000000e1102');
select is(
  (select lat from live_board()),
  34.553900::numeric,
  'but it is refused: 300 m spans two hamlets, so it cannot say which one');

reset role;
select throws_ok(
  $$ update live_rides set last_accuracy_m = 900 where last_lat is not null $$,
  '23514',
  null,
  'and nothing can write a radius past 500 m straight into the table either');

-- Freshness is evaluated on read, like every other expiry here.
reset role;
-- Only the row that has a position: `live_rides_latlng_together` refuses a timestamp
-- with no coordinate beside it, which is the constraint doing its job on the test.
update live_rides set located_at = now() - interval '6 minutes'
 where last_lat is not null;

select tests_become('00000000-0000-0000-0000-0000000e1102');
select is(
  (select lat from live_board()),
  null,
  'a position older than five minutes is withheld, because it sends somebody to '
  'where the van was and they will believe it');

select isnt(
  (select id from live_board()),
  null,
  'while the van itself stays on the board — a stale position hides the dot, not '
  'the ride');

-- Turning it off leaves the ride alone.
select tests_become('00000000-0000-0000-0000-0000000e1101');
select lives_ok(
  $$ select clear_live_location(
       (select id from live_rides where driver_id = auth.uid() and ended_at is null)) $$,
  'a driver can stop sharing without ending the ride');

reset role;
select is(
  (select count(*)::int from live_rides
    where ended_at is null and last_lat is null and located_at is null),
  1,
  'and the coordinate is gone from the row, not merely hidden on read');

-- ---------------------------------------------------------------------------
-- Expiry, and who may end a ride
-- ---------------------------------------------------------------------------
select tests_become('00000000-0000-0000-0000-0000000e1103');
select throws_ok(
  $$ select end_live((select id from live_board()), 'departed') $$,
  '42501',
  null,
  'a stranger cannot take a van off the board');

reset role;
update live_rides set expires_at = now() - interval '1 minute';

select tests_become('00000000-0000-0000-0000-0000000e1102');
select is(
  (select count(*)::int from live_board()),
  0,
  'and after 45 minutes the van drops off by itself — a stale board is worse than no '
  'board (spec 04.4)');

select * from finish();
rollback;
