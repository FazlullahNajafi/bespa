-- A village votes in one seat, and the first seed let it vote in two.
--
-- `constituency_villages` was keyed on (constituency, village), which permits the same
-- village in several constituencies. It happened immediately: the seed matched villages
-- to seats by name alone, and there are two places called Choskore — one in Kargil
-- district, one in Sankoo. Both ended up in both councils, four rows where there should
-- have been two, and `my_constituency()` picked between them with `limit 1`, which is to
-- say arbitrarily. A resident of one Choskore could have been shown the other's
-- councillor.
--
-- The generator now matches on name *and* district, taking the district from the
-- village's own ltree path rather than from the name. This index is the guarantee that
-- goes with it: a mapping that would put a village in a second seat fails loudly instead
-- of making the lookup non-deterministic.

create unique index constituency_villages_one_seat
  on constituency_villages (geo_unit_id);

-- The rows already in here came from the earlier seed, which read an aggregator rather
-- than the Gazette: different spellings, no districts beyond Kargil, and the duplicate
-- mappings above. Clearing is correct rather than merging, because the replacement is
-- machine-generated from the notification and every row is reproducible — nothing here
-- was typed by a person or edited after the fact.
--
-- On a fresh database this deletes nothing, and the seed that follows fills all three.
delete from constituency_villages;
delete from halqas;
delete from constituencies;

comment on index constituency_villages_one_seat is
  'A village votes in exactly one constituency. Guards against a name-only match putting '
  'two places that share a name into each other''s councils.';
