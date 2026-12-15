-- The electoral geography: constituency → halqa → village, and who holds each seat.
--
-- **Why this is not in `geo_units`.** A village has two parents, not one. Its
-- administrative parent is a block, which is what tenancy runs on — every village-scoped
-- RLS policy compares `profiles.village_id`, and the ltree path from `ladakh` down is how
-- containment is tested. Its electoral parent is a panchayat halqa, inside a council
-- constituency, and the two trees do not nest: a constituency draws halqas across block
-- lines. One self-referencing tree cannot hold both parentages, and re-parenting villages
-- onto the electoral tree would move the ground every policy stands on.
--
-- So the electoral axis sits beside the administrative one and points at it.
-- `constituency_villages` is the join, and `geo_units` is untouched.
--
-- **A seat holds a councillor; a village holds a panchayat.** That is why the councillor
-- lives on `constituencies` rather than in `village_contacts`: there is exactly one per
-- seat, or none — three Kargil seats drew no nomination at all in 2026 and have no
-- member, which a nullable column says precisely and a contact row would have to fake.
--
-- **Provenance.** The Gazette itself, in `docs/sources/`. S.O. 299 of 5 November 2026 is
-- the delimitation — every constituency, every panchayat halqa and ward, every village —
-- and it has a real text layer, so `scripts/gen-constituency-seed.py` extracts it and
-- refuses to write anything unless the parse matches the notification's own declared
-- counts: 22, 9, 10, 9, 9, 21, 7, 13, totalling 100.
--
-- The member names are weaker evidence and are marked as such. Order 93 of 8 December
-- 2026 publishes them, but its annexures are scans with no text layer, so those names
-- were read off the rendered page by eye. A name can be wrong here in a way a
-- constituency cannot. `source` on every row says which half is which.
--
-- No village is renamed on the strength of any of it, and nothing here can move a
-- tenancy.

create type halqa_kind as enum ('panchayat', 'municipal_ward');

create table constituencies (
  id        uuid primary key default gen_random_uuid(),
  -- Which hill council. Ladakh has eight since the 2026 reorganisation; this seeds one.
  council   text not null,
  -- The seat's number on the council, which is how the Gazette orders them.
  number    smallint not null,
  name      text not null,
  -- Seven of Kargil's twenty-one are reserved for women.
  reserved_for_women boolean not null default false,

  -- Null where the seat is vacant. Khangral, Shakar and Chiktan are, as of 2026-12.
  councillor_name    text,
  councillor_party   text,
  councillor_phone   text,
  -- A path in the `images` bucket, set by an admin later. The seed carries no
  -- photographs: publishing a picture of a named person is not something a migration
  -- should do on their behalf.
  councillor_photo   text,

  source     text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint constituencies_seat_unique unique (council, number),
  constraint constituencies_name_present check (length(btrim(name)) > 0),
  constraint constituencies_phone_e164
    check (councillor_phone is null or councillor_phone ~ '^\+[1-9][0-9]{7,14}$'),
  -- A party without a name would be a seat held by nobody from somebody.
  constraint constituencies_party_needs_holder
    check (councillor_party is null or councillor_name is not null)
);

create table halqas (
  id              uuid primary key default gen_random_uuid(),
  constituency_id uuid not null references constituencies(id) on delete cascade,
  name            text not null,
  kind            halqa_kind not null default 'panchayat',
  created_at      timestamptz not null default now(),

  constraint halqas_name_present check (length(btrim(name)) > 0),
  constraint halqas_unique_in_seat unique (constituency_id, name)
);

/**
 * Which seat a village votes in, and which halqa within it when that is known.
 *
 * The mapping hangs off the constituency rather than the halqa because that is the part
 * the sources actually state. The breakdown lists, per seat, a set of halqas *and* a set
 * of villages — it does not say which village sits in which halqa, and for most seats the
 * two lists are different lengths. Joining village to halqa would mean guessing the pair,
 * and a guess written into a table stops looking like one within a week.
 *
 * So `halqa_id` is nullable: filled where a village and a halqa share a name, null where
 * only the seat is known. A Gazette-sourced correction fills it in without moving
 * anything else, and `my_constituency` renders the halqa line only when there is one.
 */
create table constituency_villages (
  constituency_id uuid not null references constituencies(id) on delete cascade,
  geo_unit_id     uuid not null references geo_units(id) on delete cascade,
  halqa_id        uuid references halqas(id) on delete set null,
  primary key (constituency_id, geo_unit_id)
);

create index constituency_villages_geo_idx on constituency_villages (geo_unit_id);
create index halqas_constituency_idx on halqas (constituency_id);

-- ---------------------------------------------------------------------------
-- The village's own head, beside the seat's
-- ---------------------------------------------------------------------------

-- Who speaks for the village itself. `designation` already says what someone does; this
-- says which one of them to put at the top and show as the head. It is not a role name:
-- a sarpanch, a nambardar and a municipal councillor are all "the head" of somewhere.
alter table village_contacts add column is_head boolean not null default false;

-- A photograph, in the `images` bucket. Null is the normal state and the directory falls
-- back to initials, which is what it has always drawn.
alter table village_contacts add column photo_path text;

-- At most one head per geo unit: two heads is a dispute, not a directory entry.
create unique index village_contacts_one_head
  on village_contacts (geo_unit_id) where is_head;

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
--
-- Election results are public and village-scoping them would be an invention: a Kargil
-- resident may reasonably want to know who holds the neighbouring seat, and the data is
-- already published by the administration. So these three are readable by anyone signed
-- in, with no containment test.
--
-- There is no write path at all, which matches geography: corrections arrive as
-- migrations with their evidence, not through a screen. RLS is still enabled, because a
-- table without it is open to anything granted on it later.

alter table constituencies  enable row level security;
alter table halqas          enable row level security;
alter table constituency_villages enable row level security;

create policy constituencies_readable on constituencies
  for select to authenticated using (true);
create policy halqas_readable on halqas
  for select to authenticated using (true);
create policy constituency_villages_readable on constituency_villages
  for select to authenticated using (true);

-- A policy is unreachable without the GRANT.
grant select on constituencies, halqas, constituency_villages to authenticated;

-- `village_contacts` grants SELECT and nothing else — every write goes through a definer
-- function that checks `admins_geo`. The two new columns inherit that exactly, so there
-- is no grant here and `set_village_head` below is the only way to set one.

/**
 * Name the head of a place, and optionally their photograph.
 *
 * Separate from `publish_village_contact` rather than two more arguments on it, because
 * it does something that function cannot: it is the only write that has to *unset*
 * another row. Headship is exclusive — the partial unique index says so — and an admin
 * naming a new sarpanch means the old one is no longer the head, not that the insert
 * should fail on a constraint they have never heard of.
 */
create or replace function set_village_head(contact uuid, photo text default null)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  unit uuid;
begin
  select geo_unit_id into unit from village_contacts where id = contact;
  if unit is null or auth.uid() is null or not admins_geo(unit) then
    raise exception 'not_permitted' using errcode = '42501';
  end if;

  -- Stand the old head down first, or the unique index refuses the promotion.
  update village_contacts set is_head = false
   where geo_unit_id = unit and is_head and id <> contact;

  update village_contacts
     set is_head = true,
         photo_path = coalesce(nullif(btrim(coalesce(photo, '')), ''), photo_path),
         updated_at = now()
   where id = contact;
end $$;

revoke execute on function set_village_head(uuid, text) from public, anon;
grant execute on function set_village_head(uuid, text) to authenticated;

comment on table constituencies is
  'Hill council seats and who holds them. Seeded from published results; `source` names '
  'the reading, which is not the Gazette.';
comment on table constituency_villages is
  'Which seat a village votes in, with its halqa where known. The electoral tree points '
  'at the administrative one; it never reparents it.';

-- ---------------------------------------------------------------------------
-- Finding your own seat
-- ---------------------------------------------------------------------------

/**
 * The constituency the caller's village sits in, and who holds it.
 *
 * Security definer because it reads `profiles` for the caller's village and then crosses
 * into the electoral tables; the caller is only ever told about their own seat, which the
 * `auth.uid()` lookup fixes before anything else happens.
 *
 * Returns no row rather than an error when the village is not mapped to a halqa. Most of
 * the 129 seeded villages are not: the breakdown this was seeded from covers the Kargil
 * district council only, and Drass, Sankoo and Zanskar are their own councils now. A
 * village with no seat is the ordinary case for three districts out of four, so the
 * directory must render without it rather than treat it as a failure.
 */
create or replace function my_constituency()
returns table (
  id                 uuid,
  council            text,
  number             smallint,
  name               text,
  halqa              text,
  councillor_name    text,
  councillor_party   text,
  councillor_phone   text,
  councillor_photo   text,
  source             text
)
language sql stable security definer set search_path = public, extensions as $$
  select c.id, c.council, c.number, c.name, h.name,
         c.councillor_name, c.councillor_party, c.councillor_phone,
         c.councillor_photo, c.source
    from profiles p
    join constituency_villages cv on cv.geo_unit_id = p.village_id
    join constituencies c         on c.id = cv.constituency_id
    left join halqas h            on h.id = cv.halqa_id
   where p.id = (select auth.uid())
   limit 1;
$$;

revoke execute on function my_constituency() from public, anon;
grant execute on function my_constituency() to authenticated;

comment on function my_constituency is
  'The caller''s own council seat and its holder, or no row where their village is not '
  'mapped — which is the normal case outside the Kargil district council.';
