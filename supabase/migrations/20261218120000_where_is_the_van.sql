-- Where the van actually is, for the 45 minutes it is live and no longer.
--
-- The board tells you a van exists and which way it is going. The question everyone
-- then asks at the stand is "where is it", and the only answer the app had was a phone
-- call. This stores a coordinate the driver chooses to share, and nothing else.
--
-- ## It is opt-in, per ride, and it dies with the ride
--
-- A driver's position is not a profile field and must never become one. It is written
-- only by `set_live_location`, only by that ride's own driver, and it lives on
-- `live_rides` — a row that expires in 45 minutes and is already excluded from the
-- board once it does. There is deliberately no history table: a trail of where a man
-- drove last Tuesday is a different product with different consent, and once stored it
-- is subpoena-able, leakable and permanent.
--
-- ## A stale position is worse than none
--
-- `live_board()` returns the coordinate only while it is fresh. The same rule the
-- weather card follows (spec 03.1) and the same rule the board itself follows: a
-- position from twenty minutes ago sends somebody to where the van *was*, and they
-- will trust it because the app showed it. Five minutes, after which the board says
-- nothing about where it is and the rest of the card still works.
alter table live_rides
  add column last_lat   numeric(9, 6),
  add column last_lng   numeric(9, 6),
  add column located_at timestamptz,
  add constraint live_rides_latlng_together
    check ((last_lat is null) = (last_lng is null)
           and (last_lat is null) = (located_at is null)),
  add constraint live_rides_lat_sane
    check (last_lat is null or last_lat between -90 and 90),
  add constraint live_rides_lng_sane
    check (last_lng is null or last_lng between -180 and 180);

comment on column live_rides.last_lat is
  'The last position this driver chose to share, while live. Not a trail: it is '
  'overwritten, and it dies with the row.';

/**
 * The driver says where they are. Only their own live ride, only while it is live.
 *
 * No bounding box. The geocoding seed rejects anything outside Kargil because a
 * geocoder guessing at a hamlet name is usually wrong; a driver reporting their own
 * GPS is usually right, and the run to Leh leaves the district by design.
 */
create or replace function set_live_location(live uuid, lat numeric, lng numeric)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_permitted' using errcode = '42501';
  end if;

  update live_rides r
     set last_lat = lat, last_lng = lng, located_at = now()
   where r.id = set_live_location.live
     and r.driver_id = me
     and r.ended_at is null
     and r.expires_at > now();

  if not found then
    raise exception 'that van has gone' using errcode = '22023';
  end if;
end $$;

comment on function set_live_location is
  'A live driver''s own position, overwritten each time. Refuses any ride that is not '
  'the caller''s and still running.';

/** Stop sharing without ending the ride — the position goes, the van stays. */
create or replace function clear_live_location(live uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  update live_rides r
     set last_lat = null, last_lng = null, located_at = null
   where r.id = clear_live_location.live
     and r.driver_id = (select auth.uid());
end $$;

comment on function clear_live_location is
  'Turns sharing off mid-ride. Separate from end_live because a driver may want to '
  'stay on the board without saying where they are.';

-- Dropped and recreated, not replaced: `create or replace` cannot widen a function's
-- return type (42P13), and the board grows three columns here.
drop function if exists live_board();

create function live_board()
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
  contact     text,
  lat         numeric,
  lng         numeric,
  located_at  timestamptz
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
         r.contact_phone,
         -- Fresh or nothing. Evaluated on read, like every other expiry on this board.
         case when r.located_at > now() - interval '5 minutes' then r.last_lat end,
         case when r.located_at > now() - interval '5 minutes' then r.last_lng end,
         case when r.located_at > now() - interval '5 minutes' then r.located_at end
    from live_rides r
    join profiles p on p.id = r.driver_id
    join vehicles v on v.id = r.vehicle_id
   where r.ended_at is null
     and r.expires_at > now()
     and my_village_path() is not null
   order by r.went_live_at desc
   limit 50;
$$;

revoke execute on function set_live_location(uuid, numeric, numeric) from public, anon;
grant execute on function set_live_location(uuid, numeric, numeric) to authenticated;
revoke execute on function clear_live_location(uuid) from public, anon;
grant execute on function clear_live_location(uuid) to authenticated;
revoke execute on function live_board() from public, anon;
grant execute on function live_board() to authenticated;
