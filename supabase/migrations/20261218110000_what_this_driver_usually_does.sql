-- What this driver usually does, so going live stops being three keyboards.
--
-- `go_live` asks for a fare and a stand every time, as free text and a numeric field.
-- A driver at the stand with the engine running does the same run they did yesterday,
-- from the same place, for the same money — and spec 04.4's "three taps" is not three
-- taps if two of them open a keyboard in the cold.
--
-- This returns their own history, never a guess: the fares they have actually charged
-- and the stands they have actually named. The screen offers them as chips. Nothing
-- here invents a price, which matters because a wrong fare on the board is an argument
-- at the stand, and spec 01.8 #4 forbids fake data besides.
--
-- The last route comes back too, but as something to offer rather than to prefill — a
-- van silently posted to the wrong village strands whoever believed it.
create or replace function my_live_defaults()
returns table (
  last_from    text,
  last_to      text,
  last_fare    numeric,
  last_stand   text,
  recent_fares numeric[],
  recent_stands text[]
)
language sql stable security definer set search_path = public, extensions as $$
  with mine as (
    select r.from_label, r.to_label, r.fare, r.stand_note, r.went_live_at
      from live_rides r
     where r.driver_id = (select auth.uid())
     order by r.went_live_at desc
     limit 40
  ),
  latest as (select * from mine limit 1),
  fares as (
    -- Distinct, commonest first, then most recent: the fare a driver charges most is
    -- the one they want first, and ties go to whatever they did last.
    select f.fare
      from (
        select m.fare, count(*) as times, max(m.went_live_at) as seen
          from mine m where m.fare is not null group by m.fare
      ) f
     order by f.times desc, f.seen desc
     limit 5
  ),
  stands as (
    select s.stand_note
      from (
        select m.stand_note, count(*) as times, max(m.went_live_at) as seen
          from mine m
         where m.stand_note is not null and length(btrim(m.stand_note)) > 0
         group by m.stand_note
      ) s
     order by s.times desc, s.seen desc
     limit 4
  )
  select (select from_label from latest),
         (select to_label from latest),
         (select fare from latest),
         (select stand_note from latest),
         coalesce((select array_agg(fare) from fares), '{}'::numeric[]),
         coalesce((select array_agg(stand_note) from stands), '{}'::text[]);
$$;

comment on function my_live_defaults is
  'The caller''s own recent go-live choices, so the screen can offer chips instead of '
  'a keyboard. Returns only what this driver has done before — never a suggested fare.';

-- Reads the caller's own rows and nothing else, but it still goes nowhere near the
-- publishable key that ships inside the APK.
revoke execute on function my_live_defaults() from public, anon;
grant execute on function my_live_defaults() to authenticated;
