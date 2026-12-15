-- LAHDC Kargil 2026: the twenty-one seats, their halqas, and who holds them.
--
-- Idempotent, like the rest of the geography seeds: re-running corrects rather than
-- duplicates, which is what lets a Gazette-sourced fix land as an UPDATE later.
--
-- Three seats are deliberately memberless. Khangral, Shakar and Chiktan drew no
-- nomination at all in 2026, so the council has eighteen members and twenty-one seats.
-- Writing a placeholder name there would be inventing an office-holder.
--
-- Villages are matched to seats by name against `geo_units`, case-insensitively; a name
-- matching nothing is simply not mapped. That is expected and not a gap to fix by
-- guessing: this breakdown covers the Kargil district council only, and Drass, Sankoo and
-- Zanskar have been their own councils, and their own districts, since the 2026
-- reorganisation.

with src as (select 'LAHDC Kargil 2026, polled 2026-12-04, counted 2026-12-06. Party tallies from the UT administration note of 2026-12-07; per-seat halqa and village breakdown from a published aggregator citing Gazette notifications not seen. Not the Gazette.'::text as s),
seat(number, name, women, who, party) as (values
  (1, 'Choskore', false, 'Manzoor Ali', 'INC'),
  (2, 'Karkitchoo', false, 'Feroz Ahmad', 'IND'),
  (3, 'Hardass', true, 'Ishrat Fatima', 'IND'),
  (4, 'Chuliskambo', true, 'Nasreen Fatima', 'JKNC'),
  (5, 'Minjee', false, 'Ghulam Mehdi', 'INC'),
  (6, 'Shargole', false, 'Mohd Ali Chandan', 'BJP'),
  (7, 'Lotchum', true, 'Sayeeda Banoo', 'INC'),
  (8, 'Pashkum', false, 'Haji Mohd Ali', 'INC'),
  (9, 'Khangral', false, null, null),
  (10, 'Shakar', false, null, null),
  (11, 'Chiktan', false, null, null),
  (12, 'Wakha', false, 'Tsewang Norboo', 'BJP'),
  (13, 'Apati Barchay', false, 'Ali Murtaza', 'IND'),
  (14, 'Yourbaltak', true, 'Zahra Banoo', 'IND'),
  (15, 'Akchamal', false, 'Zakir Hussain', 'IND'),
  (16, 'Silmo', false, 'Gh. Mohd', 'IND'),
  (17, 'Chanchik', false, 'Nasir Hussain Munshi', 'IND'),
  (18, 'Drethang Balti Bazar', false, 'Mohd Asgar', 'IND'),
  (19, 'Goma Kargil', true, 'Najma Banoo', 'INC'),
  (20, 'Poyen', true, 'Sakina Solehey', 'IND'),
  (21, 'Baroo', true, 'Hakima Banoo', 'INC')
)
insert into constituencies (council, number, name, reserved_for_women, councillor_name, councillor_party, source)
select 'LAHDC Kargil', seat.number::smallint, seat.name, seat.women, seat.who, seat.party, src.s from seat, src
on conflict (council, number) do update set
  name = excluded.name, reserved_for_women = excluded.reserved_for_women,
  councillor_name = excluded.councillor_name,
  councillor_party = excluded.councillor_party,
  source = excluded.source, updated_at = now();

-- The 37 panchayat halqas and 17 municipal wards the seats are built from.
with h(seat_number, name, kind) as (values
  (1, 'Choskore A', 'panchayat'),
  (1, 'Choskore B', 'panchayat'),
  (1, 'Sapi', 'panchayat'),
  (1, 'Batambis', 'panchayat'),
  (2, 'Badgam', 'panchayat'),
  (2, 'Karkitchoo', 'panchayat'),
  (3, 'Hardass', 'panchayat'),
  (3, 'Shilikchay', 'panchayat'),
  (3, 'Ward 14', 'municipal_ward'),
  (4, 'Chanigund', 'panchayat'),
  (4, 'Kaksar', 'panchayat'),
  (5, 'Gongma Minjee', 'panchayat'),
  (5, 'Minjee', 'panchayat'),
  (6, 'Shargole', 'panchayat'),
  (6, 'Karamba', 'panchayat'),
  (7, 'Lotchum', 'panchayat'),
  (7, 'Tacha', 'panchayat'),
  (7, 'Skamboo', 'panchayat'),
  (8, 'Pashkum A', 'panchayat'),
  (8, 'Pashkum B', 'panchayat'),
  (9, 'Stakchay Khangral', 'panchayat'),
  (9, 'Samrah', 'panchayat'),
  (10, 'Sanjak', 'panchayat'),
  (10, 'Shakar', 'panchayat'),
  (10, 'Youkma Kharboo', 'panchayat'),
  (11, 'Chiktan', 'panchayat'),
  (11, 'Hagnis', 'panchayat'),
  (12, 'Mulbekh', 'panchayat'),
  (12, 'Wakha', 'panchayat'),
  (13, 'Apati', 'panchayat'),
  (13, 'Barchay', 'panchayat'),
  (13, 'Tumail', 'panchayat'),
  (14, 'Yourbaltak A', 'panchayat'),
  (14, 'Yourbaltak B', 'panchayat'),
  (15, 'Akchamal', 'panchayat'),
  (16, 'Chulichan', 'panchayat'),
  (16, 'Silmoo', 'panchayat'),
  (16, 'Lalung', 'panchayat'),
  (17, 'Ward 1', 'municipal_ward'),
  (17, 'Ward 2', 'municipal_ward'),
  (17, 'Ward 3', 'municipal_ward'),
  (18, 'Ward 4', 'municipal_ward'),
  (18, 'Ward 5', 'municipal_ward'),
  (19, 'Ward 6', 'municipal_ward'),
  (19, 'Ward 7', 'municipal_ward'),
  (20, 'Ward 8', 'municipal_ward'),
  (20, 'Ward 9', 'municipal_ward'),
  (20, 'Ward 15', 'municipal_ward'),
  (20, 'Ward 16', 'municipal_ward'),
  (21, 'Ward 10', 'municipal_ward'),
  (21, 'Ward 11', 'municipal_ward'),
  (21, 'Ward 12', 'municipal_ward'),
  (21, 'Ward 13', 'municipal_ward'),
  (21, 'Ward 17', 'municipal_ward')
)
insert into halqas (constituency_id, name, kind)
select c.id, h.name, h.kind::halqa_kind from h
  join constituencies c on c.council = 'LAHDC Kargil' and c.number = h.seat_number
on conflict (constituency_id, name) do update set kind = excluded.kind;

-- Villages to seats. `halqa_id` is filled only where a halqa carries the same
-- name as the village; otherwise it stays null, because the sources do not say
-- which halqa within the seat a village belongs to.
with v(seat_number, village) as (values
  (1, 'Choskore'),
  (1, 'Sapi'),
  (1, 'Batambis'),
  (2, 'Karkith'),
  (2, 'Latoo'),
  (2, 'Badgam'),
  (3, 'Hardass'),
  (3, 'Shelikchay'),
  (3, 'Biathang Kharul'),
  (4, 'Chuliskambo'),
  (4, 'Kaksar'),
  (4, 'Chanigund'),
  (5, 'Minjee'),
  (5, 'Gongma Minjee'),
  (6, 'Khachay'),
  (6, 'Shargole'),
  (6, 'Tingdoo'),
  (6, 'Karamba'),
  (6, 'Phoo'),
  (7, 'Drakait'),
  (7, 'Lotchum'),
  (7, 'Nunumchay'),
  (7, 'Karith'),
  (7, 'Kukstay'),
  (7, 'Tacha'),
  (7, 'Skamboo'),
  (8, 'Pashkum'),
  (9, 'Stakchay'),
  (9, 'Samrah'),
  (10, 'Sanjak'),
  (10, 'Shakar'),
  (10, 'Lamso'),
  (10, 'Sandoo'),
  (11, 'Chiktan'),
  (11, 'Hagnis'),
  (12, 'Mulbak'),
  (12, 'Mulbekh'),
  (12, 'Wakha'),
  (13, 'Apati'),
  (13, 'Barchay'),
  (13, 'Tumail'),
  (14, 'Yourbaltak'),
  (15, 'Akchamal'),
  (16, 'Chulichan'),
  (16, 'Silmo'),
  (16, 'Lalung'),
  (17, 'Chanchik'),
  (18, 'Drethang'),
  (18, 'Dass Pisho'),
  (19, 'Goma Kargil'),
  (20, 'Poyen'),
  (20, 'Andoo'),
  (21, 'Baroo'),
  (21, 'Zamstyang')
)
insert into constituency_villages (constituency_id, geo_unit_id, halqa_id)
select c.id, g.id,
       (select h.id from halqas h
         where h.constituency_id = c.id
           and lower(btrim(h.name)) = lower(btrim(v.village))
         limit 1)
  from v
  join constituencies c on c.council = 'LAHDC Kargil' and c.number = v.seat_number
  join geo_units g on lower(btrim(g.name_en)) = lower(btrim(v.village))
                  and g.type in ('village', 'town')
on conflict (constituency_id, geo_unit_id) do update
  set halqa_id = coalesce(excluded.halqa_id, constituency_villages.halqa_id);
