-- A fix good to 500 m cannot say which village you are in.
--
-- 500 m was chosen as "obviously broken GPS" without checking it against the ground.
-- The ground answers plainly: a driver standing in Gongma Minjee reported
-- 34.485474, 76.099920 with accuracy 300 m, and that point is 299 m from Minjee's
-- centre and 1,317 m from Gongma Minjee's. The van was drawn in the wrong village at
-- an accuracy the old floor called acceptable.
--
-- Kargil's hamlets sit a few hundred metres apart — Gongma Minjee is literally upper
-- Minjee — so a radius of half a kilometre covers two or three of them. 100 m is below
-- the gap between neighbours, which is the distance that has to be resolved for "where
-- is the van" to mean anything.
--
-- The cost is that an indoor fix is now usually refused. That is the right trade: a
-- driver sitting at home is not driving, and a van drawn confidently in the next
-- hamlet is worse than no van at all. In the open, with sky visible, a handset
-- resolves 5-20 m and nothing here changes.
--
-- The column keeps its <= 500 bound. It is a sanity check on what may be stored, not
-- the policy, and nothing over 100 reaches it while this function is the only writer.

create or replace function set_live_location(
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

  if accuracy_m is not null and accuracy_m > 100 then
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
  '100 m — below the distance between neighbouring hamlets here, which is what has to '
  'be resolved for the dot to mean anything.';

revoke execute on function set_live_location(uuid, numeric, numeric, numeric) from public;
revoke execute on function set_live_location(uuid, numeric, numeric, numeric)
  from anon, authenticated;
grant execute on function set_live_location(uuid, numeric, numeric, numeric) to authenticated;
