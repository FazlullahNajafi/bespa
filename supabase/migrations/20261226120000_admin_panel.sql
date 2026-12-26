-- The super administrator's way in, for the website in `web/`.
--
-- Until now `admin_grants` had exactly one policy — `user_id = auth.uid()` — and no
-- insert, update or delete policy at all. A super administrator could see their own
-- grant and write nothing, which is why making a sarpanch an admin was a SQL statement
-- run by hand (docs/making-someone-an-admin.md).
--
-- That was the right default and it is kept. The table stays unwritable through RLS;
-- what follows are security-definer functions, every one of which refuses a caller who
-- is not a super administrator. The October privilege escalation came from a GRANT that
-- looked narrower than it was, so the rule here is that the check lives in the function
-- body, runs first, and is asserted in supabase/tests/admin_panel.test.sql — not left
-- to whichever screen happens to call it.
--
-- `roles` is still not user-writable and nothing here changes that: the table's own
-- `admin_grants_role_is_scoped` check allows only `panchayat_admin` and
-- `district_admin`, so a super administrator cannot mint another super administrator
-- through this path.

-- PT403: PostgREST reads the digits after `PT` as an HTTP status, so this surfaces as a
-- 403 rather than a 500. A plain `errcode = 'forbidden'` is not a condition name and
-- fails at runtime.
create or replace function assert_super_admin() returns void
  language plpgsql stable security definer set search_path = public as $$
begin
  if not has_role('super_admin'::user_role) then
    raise exception 'not a super administrator' using errcode = 'PT403';
  end if;
end $$;

comment on function assert_super_admin is
  'Refuses anyone who is not a super administrator, as a 403. Called first by every '
  'function in the admin panel, so the check cannot be forgotten by a caller.';

/** Counts for the panel''s front page. Cheap, and all of it already public to an admin. */
create or replace function admin_overview()
returns table (
  villages bigint, people bigint, admins bigint, drivers bigint,
  live_now bigint, notices bigint, pending_places bigint, pending_photos bigint
)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  perform assert_super_admin();
  return query
    select (select count(*) from geo_units where type = 'village'),
           (select count(*) from profiles),
           (select count(distinct user_id) from admin_grants),
           (select count(*) from profiles where roles && '{driver}'::user_role[]),
           (select count(*) from live_rides where ended_at is null and expires_at > now()),
           (select count(*) from notices),
           (select count(*) from places where status = 'pending'),
           (select count(*) from gallery_images where status = 'pending');
end $$;

/** Every grant, with the names a human needs to read it. */
create or replace function admin_list_grants()
returns table (
  id uuid, user_id uuid, full_name text, village text,
  unit_id uuid, unit_name text, unit_type text,
  role user_role, granted_at timestamptz, granted_by_name text, note text
)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  perform assert_super_admin();
  return query
    select ag.id, ag.user_id, p.full_name, home.name_en,
           ag.geo_unit_id, u.name_en, u.type::text,
           ag.role, ag.granted_at, gb.full_name, ag.note
      from admin_grants ag
      join profiles p on p.id = ag.user_id
      join geo_units u on u.id = ag.geo_unit_id
      left join geo_units home on home.id = p.village_id
      left join profiles gb on gb.id = ag.granted_by
     order by ag.granted_at desc;
end $$;

/**
 * Find a person to grant to.
 *
 * This returns email addresses, which no other query in this project does — the app
 * never shows one. An administrator has to be able to tell two people named Najafi
 * apart before handing one of them a village's megaphone, and the name alone will not
 * do it. It is gated on the role like everything else here, and the search is required
 * rather than optional so the function cannot be used to walk the whole user table.
 */
create or replace function admin_find_people(q text)
returns table (
  id uuid, full_name text, email text, village text, roles user_role[], grants bigint
)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  perform assert_super_admin();
  if coalesce(btrim(q), '') = '' then
    raise exception 'search for a name or an email address' using errcode = 'PT422';
  end if;
  return query
    select p.id, p.full_name, au.email::text, g.name_en, p.roles,
           (select count(*) from admin_grants ag where ag.user_id = p.id)
      from profiles p
      join auth.users au on au.id = p.id
      left join geo_units g on g.id = p.village_id
     where p.full_name ilike '%' || btrim(q) || '%'
        or au.email ilike '%' || btrim(q) || '%'
     order by p.full_name
     limit 25;
end $$;

/** The units a grant may name: villages, blocks and districts, deepest last. */
create or replace function admin_list_units()
returns table (id uuid, name_en text, type text, path text)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  perform assert_super_admin();
  return query
    select u.id, u.name_en, u.type::text, u.path::text
      from geo_units u
     order by u.path;
end $$;

/**
 * Hand someone a role over a geo unit.
 *
 * `granted_by` is stamped from `auth.uid()` and never from an argument: the audit trail
 * is worthless if the caller can write someone else's name into it. A repeat grant is
 * not an error — the unique constraint makes it a no-op and the existing id comes back,
 * because an administrator clicking twice should not be shown a failure.
 */
create or replace function admin_grant_role(
  target uuid, unit uuid, r user_role, note text default null
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare new_id uuid;
begin
  perform assert_super_admin();

  if not exists (select 1 from profiles where id = target) then
    raise exception 'no such person' using errcode = 'PT404';
  end if;
  if not exists (select 1 from geo_units where id = unit) then
    raise exception 'no such place' using errcode = 'PT404';
  end if;

  insert into admin_grants (user_id, geo_unit_id, role, granted_by, note)
  values (target, unit, r, (select auth.uid()), nullif(btrim(coalesce(note, '')), ''))
  on conflict (user_id, geo_unit_id, role) do nothing
  returning id into new_id;

  if new_id is null then
    select ag.id into new_id from admin_grants ag
     where ag.user_id = target and ag.geo_unit_id = unit and ag.role = r;
  end if;
  return new_id;
end $$;

/**
 * Take one back.
 *
 * The row goes rather than gaining a revoked flag. `admins_geo` reads this table
 * directly and a flag it did not know about would be a grant that looks revoked on the
 * screen and still works in the database.
 */
create or replace function admin_revoke_grant(grant_id uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare gone int;
begin
  perform assert_super_admin();
  delete from admin_grants where id = grant_id;
  get diagnostics gone = row_count;
  return gone > 0;
end $$;

/** What is waiting to be reviewed, both kinds in one list. */
create or replace function admin_pending_queue()
returns table (
  kind text, id uuid, label text, village text,
  submitted_by_name text, created_at timestamptz, storage_path text
)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  perform assert_super_admin();
  return query
    select 'place'::text, pl.id, pl.name_en, g.name_en, p.full_name, pl.created_at,
           (pl.photo_paths)[1]
      from places pl
      join profiles p on p.id = pl.submitted_by
      left join geo_units g on g.id = pl.geo_unit_id
     where pl.status = 'pending'
    union all
    select 'photo'::text, gi.id, coalesce(gi.caption, '(no caption)'), g.name_en,
           p.full_name, gi.created_at, gi.storage_path
      from gallery_images gi
      join profiles p on p.id = gi.uploaded_by
      left join geo_units g on g.id = gi.geo_unit_id
     where gi.status = 'pending'
     order by 6;
end $$;

-- `revoke ... from public` does NOT close a function to `anon`: Supabase grants EXECUTE
-- to anon, authenticated and service_role explicitly on every new function in public,
-- and revoking from PUBLIC leaves those alone. anon has to be named. `authenticated`
-- keeps EXECUTE on purpose — the administrator is an authenticated user, and the role
-- check is inside each function rather than in the grant.
do $$
declare f text;
begin
  foreach f in array array[
    'assert_super_admin()',
    'admin_overview()',
    'admin_list_grants()',
    'admin_find_people(text)',
    'admin_list_units()',
    'admin_grant_role(uuid, uuid, user_role, text)',
    'admin_revoke_grant(uuid)',
    'admin_pending_queue()'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
