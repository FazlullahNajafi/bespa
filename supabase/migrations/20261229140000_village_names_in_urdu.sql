-- ---------------------------------------------------------------------------
-- The village names, in the script the people choosing them read
-- ---------------------------------------------------------------------------
-- `geo_units.name_ur` is null for all 129 villages and all 15 blocks; 3 rows of 150
-- carry one. So an Urdu reader walks the list that sets their tenancy in Latin script,
-- and the picker's subtitle — written for exactly this — has never drawn anything.
--
-- Filling it in is transliteration, and transliteration is not a thing to guess at
-- silently. A wrong village name does not look wrong. It looks like a different
-- village, and picking it sets the tenancy that gates every read the app makes: the
-- directory, the notices, the transport, all of it.
--
-- Hence two columns, not one.
--
--   `name_ur`       what the app shows. Untouched by any draft. Null until a person
--                   who reads Urdu has looked at the row and said yes.
--   `name_ur_draft` a machine transliteration, seeded by scripts/draft-village-names.py
--                   and visible only in the admin panel.
--
-- The draft is a suggestion to a reviewer and never a value to a villager. A single
-- column would have made them the same thing the moment it was filled, and nothing
-- downstream would have been able to tell the difference.
alter table geo_units add column if not exists name_ur_draft text;

comment on column geo_units.name_ur_draft is
  'Machine-transliterated suggestion for name_ur, shown only in the admin panel. '
  'Never read by the app: a draft is a question for a reviewer, not an answer for a user.';

-- ---------------------------------------------------------------------------
-- admin_list_geo_names
-- ---------------------------------------------------------------------------
/**
 * Every unit worth naming, with where it sits, what it is called now, and what the
 * draft suggests. Ordered so a reviewer walks block by block rather than alphabetically
 * across the district — names are easier to judge beside their neighbours.
 */
create or replace function admin_list_geo_names()
returns table (
  id uuid,
  type text,
  name_en text,
  name_ur text,
  name_ur_draft text,
  parent_name text,
  district_name text
)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  perform assert_super_admin();
  return query
    select g.id,
           g.type::text,
           g.name_en,
           g.name_ur,
           g.name_ur_draft,
           p.name_en,
           d.name_en
      from geo_units g
      left join geo_units p on p.id = g.parent_id
      left join geo_units d on d.id = p.parent_id
     where g.type in ('village', 'block', 'town')
     order by coalesce(d.name_en, ''), coalesce(p.name_en, ''), g.name_en;
end $$;

comment on function admin_list_geo_names is
  'Geo units and their Urdu names, with the machine draft beside each. Super admin only.';

-- ---------------------------------------------------------------------------
-- admin_set_geo_name
-- ---------------------------------------------------------------------------
/**
 * Confirm or change a unit's Urdu name.
 *
 * `geo_units` grants no UPDATE to anyone — geography is seeded from LGD codes and the
 * revenue spreadsheet, and the October escalation came from a GRANT that looked
 * narrower than it was. So this writes as definer, after the super-admin check, and
 * touches exactly one column. A blank clears the name rather than storing an empty
 * string, so "not yet reviewed" stays one state and not two.
 */
create or replace function admin_set_geo_name(unit uuid, name_ur text)
returns boolean
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  cleaned text := nullif(btrim(name_ur), '');
begin
  perform assert_super_admin();

  update geo_units g
     set name_ur = cleaned
   where g.id = unit
     and g.type in ('village', 'block', 'town');

  return found;
end $$;

comment on function admin_set_geo_name is
  'Sets a geo unit''s Urdu name. Super admin only; geo_units itself grants no UPDATE.';

revoke execute on function admin_list_geo_names() from anon, authenticated;
revoke execute on function admin_set_geo_name(uuid, text) from anon, authenticated;
grant execute on function admin_list_geo_names() to authenticated;
grant execute on function admin_set_geo_name(uuid, text) to authenticated;
