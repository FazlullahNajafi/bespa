-- ---------------------------------------------------------------------------
-- geo_children: say how many children, not merely whether there are any
-- ---------------------------------------------------------------------------
-- The onboarding picker's rows carry a subtitle meant for the place's Urdu name, and
-- `name_ur` is null for all 129 villages and all 15 blocks — 3 rows of 150 have one. So
-- the subtitle has never drawn anything, and an Urdu reader walks the list that decides
-- their tenancy reading Latin.
--
-- Filling those names in is transliteration work for a Purgi speaker and not a thing to
-- guess at: a wrong village name does not look wrong, it looks like a different village,
-- and picking it sets the tenancy that gates every read the app makes.
--
-- What this does is give that empty line something true to say in the meantime. "24
-- villages" under a block is the question the reader actually has at that step — am I in
-- the right block? — and it is the same figure the design's own row shows as a stat chip.
--
-- The count replaces the `exists` rather than joining it: one correlated subquery where
-- there were two, so the row is no more expensive than it was.
drop function if exists geo_children(uuid);

create function geo_children(parent uuid default null)
returns table (
  id       uuid,
  type     geo_type,
  name_en  text,
  name_ur  text,
  name_bft text,
  slug     text,
  has_children boolean,
  child_count  integer
)
language sql
stable
security invoker           -- deliberately invoker: geo_units RLS is the access rule
set search_path = public, extensions
as $$
  select g.id, g.type, g.name_en, g.name_ur, g.name_bft, g.slug,
         c.n > 0 as has_children,
         c.n     as child_count
    from geo_units g
   cross join lateral (
     select count(*)::integer as n from geo_units k where k.parent_id = g.id
   ) c
   where g.parent_id is not distinct from parent
   order by g.name_en;
$$;

comment on function geo_children is
  'Children of a geo unit for the cascading onboarding picker, each with how many '
  'children of its own. Pass null for the root (UT).';

-- The drop took the grants with it.
revoke execute on function geo_children(uuid) from public;
grant execute on function geo_children(uuid) to authenticated;
