-- How sure the van's position is, and refusing the ones that are not sure at all.
--
-- ## A coordinate without its accuracy cannot be judged
--
-- `set_live_location` took a latitude and a longitude and drew them as a dot. On the
-- test phone that produced three positions in two days: two agreeing to 87 metres, and
-- one **8.2 kilometres** away in the middle of nowhere. The handset knew perfectly well
-- that the third was a cell-tower guess — `coords.accuracy` said so — and nothing asked.
--
-- A passenger reads a dot as "the van is there". If the fix is good to 20 metres that
-- is true, and if it is good to 2 kilometres it is a lie the app told confidently. So
-- the radius travels with the point, the map draws it as a circle, and the reader can
-- see the difference between "outside the shop" and "somewhere in this valley".
--
-- ## And the hopeless ones do not travel at all
--
-- Past about half a kilometre there is nothing worth drawing: the circle covers the
-- whole village and the dot inside it is noise. Those are rejected here rather than
-- filtered in the app, because the app is not the only thing that can call this.
alter table live_rides
  add column last_accuracy_m numeric(7, 1),
  add constraint live_rides_accuracy_sane
    check (last_accuracy_m is null or (last_accuracy_m >= 0 and last_accuracy_m <= 500));

comment on column live_rides.last_accuracy_m is
  'Radius in metres the handset reported for the last fix. Null when it did not say. '
  'Capped at 500: a looser fix is refused by set_live_location rather than stored.';

-- Replaced rather than overloaded: a third argument on `create or replace` makes a
-- second function, and PostgREST will happily keep routing two-argument calls to the
-- old body, which would go on storing accuracy-less points for ever.
drop function if exists set_live_location(uuid, numeric, numeric);

create function set_live_location(
  live uuid,
  lat numeric,
  lng numeric,
  accuracy_m numeric default null
)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_permitted' using errcode = '42501';
  end if;

  if accuracy_m is not null and accuracy_m > 500 then
    -- Not an error, and deliberately not one. The driver did nothing wrong and there
    -- is nothing for them to fix; the handset simply could not see the sky. The last
    -- position it *was* sure of stands until it goes stale on its own, which is the
    -- behaviour the board already has for everything else.
    return;
  end if;

  update live_rides r
     set last_lat = lat,
         last_lng = lng,
         last_accuracy_m = accuracy_m,
         located_at = now()
   where r.id = set_live_location.live
     and r.driver_id = me
     and r.ended_at is null
     and r.expires_at > now();

  if not found then
    raise exception 'that van has gone' using errcode = '22023';
  end if;
end $$;

comment on function set_live_location(uuid, numeric, numeric, numeric) is
  'Record where this ride is now. Driver-only, and silently ignores a fix looser than '
  '500 m rather than drawing a dot the reader would trust.';

revoke execute on function set_live_location(uuid, numeric, numeric, numeric) from public;
grant execute on function set_live_location(uuid, numeric, numeric, numeric) to authenticated;

-- The board grows one column, so dropped and recreated again: `create or replace`
-- cannot widen a function's return type (42P13).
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
  located_at  timestamptz,
  accuracy_m  numeric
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
         case when r.located_at > now() - interval '5 minutes' then r.located_at end,
         case when r.located_at > now() - interval '5 minutes' then r.last_accuracy_m end
    from live_rides r
    join profiles p on p.id = r.driver_id
    join vehicles v on v.id = r.vehicle_id
   where r.ended_at is null
     and r.expires_at > now()
     and my_village_path() is not null
   order by r.went_live_at desc
   limit 50;
$$;

revoke execute on function live_board() from public, anon;
grant execute on function live_board() to authenticated;
