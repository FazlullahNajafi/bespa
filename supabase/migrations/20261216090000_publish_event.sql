-- Writing an event, and taking one back.
--
-- `events` grants SELECT and nothing else, like every other user-writable table here, so
-- these two definer functions are the only way a row appears or leaves. Both check
-- `admins_geo`, which is true for the unit itself and anything beneath it: a village
-- admin may post to their village, a district admin to the whole district, and a village
-- admin naming the district is refused because the district is an ancestor of their
-- scope rather than a descendant.

create or replace function publish_event(
  geo_unit      uuid,
  title         text,
  starts_on     date,
  category      event_category,
  description   text default null,
  ends_on       date default null,
  follows_hijri boolean default false
)
returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  me     uuid := auth.uid();
  new_id uuid;
begin
  if me is null or not admins_geo(geo_unit) then
    raise exception 'not_permitted' using errcode = '42501';
  end if;

  -- The table's own constraint would catch this, but a constraint violation reaches the
  -- client as a SQLSTATE with no `ErrorCode` mapping and surfaces as "something went
  -- wrong". A composer that let someone pick an end before a start should say so.
  if ends_on is not null and ends_on < starts_on then
    raise exception 'an event cannot end before it starts' using errcode = '22023';
  end if;

  -- A single-day event stores null rather than the same date twice: "ends when it
  -- starts" and "lasts one day" are the same fact, and keeping one of them means the
  -- screen never has to ask which it is looking at.
  insert into events (geo_unit_id, title, description, category, starts_on, ends_on,
                      follows_hijri, created_by)
  values (geo_unit, btrim(title), nullif(btrim(coalesce(description, '')), ''),
          category, starts_on,
          case when ends_on = starts_on then null else ends_on end,
          follows_hijri, me)
  returning id into new_id;

  return new_id;
end $$;

/**
 * Remove an event.
 *
 * Deleted rather than hidden: an event is a claim about a date, and a cancelled one that
 * lingers invisibly is a row waiting to reappear through some later query. The notices
 * module keeps history because a notice is a record of something said; a calendar entry
 * is not.
 */
create or replace function withdraw_event(event uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  unit uuid;
begin
  select geo_unit_id into unit from events where id = event;
  if unit is null or auth.uid() is null or not admins_geo(unit) then
    raise exception 'not_permitted' using errcode = '42501';
  end if;

  delete from events where id = event;
end $$;

revoke execute on function publish_event(uuid, text, date, event_category, text, date, boolean)
  from public, anon;
grant execute on function publish_event(uuid, text, date, event_category, text, date, boolean)
  to authenticated;

revoke execute on function withdraw_event(uuid) from public, anon;
grant execute on function withdraw_event(uuid) to authenticated;

/**
 * Every offset ever set for a place, newest first.
 *
 * Readable by anyone signed in, deliberately. A religious date that the app has shifted
 * must be answerable with a name and a reason, and an audit trail only the person who
 * wrote it can read is not an audit trail.
 */
create or replace function hijri_offset_history(unit uuid)
returns table (offset_days smallint, set_by_name text, set_at timestamptz, note text)
language sql stable security definer set search_path = public, extensions as $$
  select l.offset_days, p.full_name, l.set_at, l.note
    from hijri_offset_log l
    left join profiles p on p.id = l.set_by
   where l.geo_unit_id = unit
   order by l.set_at desc
   limit 20;
$$;

revoke execute on function hijri_offset_history(uuid) from public, anon;
grant execute on function hijri_offset_history(uuid) to authenticated;
