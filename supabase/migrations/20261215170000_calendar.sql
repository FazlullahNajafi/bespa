-- The dual calendar (spec 05.1–05.3): events a village keeps, and the Hijri date it keeps
-- them by.
--
-- **The hard part is not computing a Hijri date, it is correcting one.** Spec 05 is blunt
-- about this: an algorithmic Hijri date — Umm al-Qura, tabular civil, any of them — will
-- disagree with the date Kargil actually observes, because the month begins when the moon
-- is seen here and not when a table says it was. A calendar that prints the wrong day for
-- Muharram is worse than no calendar: people plan around it.
--
-- So `hijri_offsets` carries a district-level correction of −2…+2 days, set by an admin
-- after the sighting, and `src/lib/hijri.ts` computes the base date. No library is
-- installed for this; none of them has the part that matters, and the arithmetic is sixty
-- lines. The offset is the feature.
--
-- **Events are village-scoped like everything else**, by the same ltree containment the
-- notices use, so a district-level event appears in every village under it and a village
-- event stays home.

-- `event_category` already exists, from the first enums migration, and its vocabulary is
-- better than the one this would have invented: it separates `religious_islamic` from
-- `religious_buddhist`. That is not a nicety in a district where Kargil keeps Muharram
-- and Zanskar keeps Losar, and one calendar now serves both.

create table events (
  id          uuid primary key default gen_random_uuid(),
  geo_unit_id uuid not null references geo_units(id) on delete cascade,
  -- Denormalised by trigger, as `notices` and `village_contacts` do: the visibility rule
  -- is an ltree containment test, and joining through geo_units on every policy check is
  -- an index scan against a sequential one.
  geo_path    extensions.ltree not null,

  title       text not null,
  description text,
  -- No default: every category is an icon *and* a word (spec 08.6), and a composer that
  -- silently files a Buddhist festival under a default is worse than one that asks.
  category    event_category not null,

  /**
   * Gregorian, always, because that is what a phone's clock and every reminder work in.
   * The Hijri date is derived for display — never stored — so that correcting an offset
   * corrects every event at once instead of leaving a thousand rows to migrate.
   */
  starts_on   date not null,
  /** Null for a single day. Multi-day festivals set it. */
  ends_on     date,

  /**
   * Set when the event follows the Hijri year rather than the Gregorian one. It changes
   * nothing about how the row is read; it records why next year's date will move by
   * eleven days, which is otherwise indistinguishable from someone mistyping it.
   */
  follows_hijri boolean not null default false,

  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint events_title_present check (length(btrim(title)) > 0),
  constraint events_ends_after_start check (ends_on is null or ends_on >= starts_on)
);

create index events_geo_idx   on events using gist (geo_path);
create index events_start_idx on events (starts_on);

create or replace function events_set_path() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  select path into new.geo_path from geo_units where id = new.geo_unit_id;
  if new.geo_path is null then
    raise exception 'no_such_geo_unit' using errcode = '22023';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger events_path
  before insert or update of geo_unit_id on events
  for each row execute function events_set_path();

-- ---------------------------------------------------------------------------
-- The correction that makes the Hijri date local
-- ---------------------------------------------------------------------------

/**
 * One row per district, holding how many days the observed month differs from the
 * computed one.
 *
 * Deliberately not per village: the moon is sighted for a district, and letting two
 * villages twelve miles apart disagree about which day is Eid would be the app inventing
 * a dispute. `set_hijri_offset` records who changed it and when, because this is a
 * religious date and "the app said so" must be answerable with a name.
 */
create table hijri_offsets (
  geo_unit_id uuid primary key references geo_units(id) on delete cascade,
  offset_days smallint not null default 0,
  set_by      uuid references profiles(id),
  set_at      timestamptz not null default now(),
  note        text,

  constraint hijri_offsets_sane check (offset_days between -2 and 2)
);

create table hijri_offset_log (
  id          uuid primary key default gen_random_uuid(),
  geo_unit_id uuid not null references geo_units(id) on delete cascade,
  offset_days smallint not null,
  set_by      uuid references profiles(id),
  set_at      timestamptz not null default now(),
  note        text
);

create index hijri_offset_log_unit_idx on hijri_offset_log (geo_unit_id, set_at desc);

/**
 * The offset that applies to the caller: their district's, else zero.
 *
 * Walks up from the village rather than reading a column on it, so a district admin sets
 * one value and every village beneath it follows — and a village that has never been
 * given one still gets a sane answer rather than no calendar.
 */
create or replace function my_hijri_offset()
returns smallint
language sql stable security definer set search_path = public, extensions as $$
  select coalesce((
    select h.offset_days
      from profiles p
      join geo_units v on v.id = p.village_id
      join geo_units a on v.path <@ a.path
      join hijri_offsets h on h.geo_unit_id = a.id
     where p.id = (select auth.uid())
     order by nlevel(a.path) desc
     limit 1
  ), 0::smallint);
$$;

create or replace function set_hijri_offset(unit uuid, days smallint, why text default null)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null or not admins_geo(unit) then
    raise exception 'not_permitted' using errcode = '42501';
  end if;
  if days < -2 or days > 2 then
    raise exception 'an offset beyond two days is a different calendar, not a correction'
      using errcode = '22023';
  end if;

  insert into hijri_offsets (geo_unit_id, offset_days, set_by, set_at, note)
  values (unit, days, (select auth.uid()), now(), nullif(btrim(coalesce(why, '')), ''))
  on conflict (geo_unit_id) do update
    set offset_days = excluded.offset_days, set_by = excluded.set_by,
        set_at = excluded.set_at, note = excluded.note;

  -- Appended, never updated. The current value says what the date is; the log says who
  -- decided it and when, which is the question actually asked after the fact.
  insert into hijri_offset_log (geo_unit_id, offset_days, set_by, note)
  values (unit, days, (select auth.uid()), nullif(btrim(coalesce(why, '')), ''));
end $$;

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------

alter table events           enable row level security;
alter table hijri_offsets    enable row level security;
alter table hijri_offset_log enable row level security;

-- Same containment rule as notices: a village sees its own events and everything
-- published above it.
-- `operator(extensions.<@)`, not a bare `<@`. A policy carries no `search_path`, and
-- ltree's operators live in the `extensions` schema, so the bare form resolves on this
-- machine and fails on the hosted project with "operator does not exist". Both other
-- containment policies here are written the same way, for the same reason.
create policy events_readable on events
  for select to authenticated
  using (my_village_path() is not null
         and my_village_path() operator(extensions.<@) geo_path);

create policy hijri_offsets_readable on hijri_offsets
  for select to authenticated using (true);
create policy hijri_offset_log_readable on hijri_offset_log
  for select to authenticated using (true);

grant select on events, hijri_offsets, hijri_offset_log to authenticated;

-- No insert or update grant anywhere: rows are created by definer functions, as every
-- other user-writable table here does it.
revoke execute on function set_hijri_offset(uuid, smallint, text) from public, anon;
grant execute on function set_hijri_offset(uuid, smallint, text) to authenticated;
revoke execute on function my_hijri_offset() from public, anon;
grant execute on function my_hijri_offset() to authenticated;

comment on table hijri_offsets is
  'How many days the observed Hijri month differs from the computed one, per district. '
  'The offset is the feature: an algorithmic date is not the date Kargil keeps.';
