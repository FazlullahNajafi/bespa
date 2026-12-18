-- A claim is one person, and people do not travel one at a time.
--
-- `live_claims` has carried a row per passenger since 20261107090000, and the board
-- counts rows. So four cousins walking to the stand together produce one claim, the
-- driver reads "1 person is coming", keeps three seats on the board, and finds his van
-- full with two people still standing there. The board was wrong in the direction that
-- strands somebody, which is the direction that matters.
--
-- A column rather than four rows: they are one party arriving together, and splitting
-- them would let half expire while the other half did not.
alter table live_claims
  add column people smallint not null default 1
    constraint live_claims_people_sane check (people between 1 and 8);

comment on column live_claims.people is
  'How many are coming together on this claim. 1 is the ordinary case. Capped at 8 '
  'because the largest shared vehicle here seats 12 and a claim is a courtesy, not a '
  'booking — a number past that is a typo, not a party.';

-- The old two-argument form has to go, not just be replaced. `create or replace` with
-- a new parameter creates an *overload*: both signatures would exist, `comment on
-- function` becomes ambiguous and fails, and — worse if it had not failed — PostgREST
-- would happily route a two-argument call to the old body, which ignores the party
-- size entirely. A silently ignored group is the exact bug this migration is for.
drop function if exists claim_live_seat(uuid, text);

-- The claim takes the party size, and still extends rather than failing on a second
-- tap: someone who has realised two more are coming is telling the truth later, and
-- refusing that leaves the driver with the worse number.
create or replace function claim_live_seat(
  live uuid,
  pickup_note text default null,
  people smallint default 1
)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  ok boolean;
  party smallint := greatest(1, least(coalesce(claim_live_seat.people, 1), 8));
begin
  if me is null then
    raise exception 'not_permitted' using errcode = '42501';
  end if;

  select true into ok from live_rides r
   where r.id = claim_live_seat.live and r.ended_at is null and r.expires_at > now();

  if ok is null then
    raise exception 'that van has gone' using errcode = '22023';
  end if;

  insert into live_claims (live_id, passenger_id, pickup_note, people)
  values (claim_live_seat.live, me,
          nullif(btrim(coalesce(claim_live_seat.pickup_note, '')), ''),
          party)
  on conflict (live_id, passenger_id) do update
     set pickup_note = excluded.pickup_note,
         people      = excluded.people,
         expires_at  = now() + interval '10 minutes';
end $$;

comment on function claim_live_seat(uuid, text, smallint) is
  'Spec 04.4''s "I''m coming", for a party of one to eight — holds nothing, tells the '
  'driver how many to expect, and expires in ten minutes.';

-- The board counts people, not claims. This is the line the whole migration exists for.
create or replace function live_board()
returns table (
  id          uuid,
  driver_id   uuid,
  driver_name text,
  vehicle     vehicle_type,
  registration text,
  from_label  text,
  to_label    text,
  seats_free  smallint,
  claimed     int,
  fare        numeric,
  stand_note  text,
  went_live_at timestamptz,
  expires_at  timestamptz,
  contact     text
)
language sql stable security definer set search_path = public, extensions as $$
  select r.id,
         r.driver_id,
         p.full_name,
         v.type,
         v.registration,
         r.from_label,
         r.to_label,
         r.seats_free,
         (select coalesce(sum(c.people), 0)::int from live_claims c
           where c.live_id = r.id and c.expires_at > now()),
         r.fare,
         r.stand_note,
         r.went_live_at,
         r.expires_at,
         r.contact_phone
    from live_rides r
    join profiles p on p.id = r.driver_id
    join vehicles v on v.id = r.vehicle_id
   where r.ended_at is null
     and r.expires_at > now()
     and my_village_path() is not null
   order by r.went_live_at desc
   limit 50;
$$;

-- The old two-argument signature is gone; grant the new one and close it to the
-- publishable key, which ships inside the APK.
revoke execute on function claim_live_seat(uuid, text, smallint) from public, anon;
grant execute on function claim_live_seat(uuid, text, smallint) to authenticated;
revoke execute on function live_board() from public, anon;
grant execute on function live_board() to authenticated;
