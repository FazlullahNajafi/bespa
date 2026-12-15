#!/usr/bin/env python3
"""Generate `supabase/seed/006_constituencies.sql` from the Ladakh Gazette.

    python scripts/gen-constituency-seed.py

Reads `docs/sources/so299.pdf` — the delimitation notification of 5 November 2026, made
under section 5(1) of the LAHDC Act 1997 as amended — and writes the seed. Like the other
generators here, the output is committed and the generator is re-run rather than the
output edited.

**Why the PDFs are in the repository.** Every village's council seat, and the name of the
person who holds it, rests on these five documents. A government website reorganises; a
notification that the whole electoral geography depends on should not be a dead link. They
total about 5 MB, which is the cheapest insurance in the project.

The five, and what each settles:

    so1881.pdf  S.O. 298, 10 Nov 2026 — eight LAHDCs, one per district
    so299.pdf   S.O. 299,  5 Nov 2026 — delimitation: every constituency, halqa, village
    so1879.pdf  Order 546,  6 Nov 2026 — seats reserved for women
    so1882.pdf  Order 551, 10 Nov 2026 — the election schedule
    so1899.pdf  Order  93,  8 Dec 2026 — the members declared elected

**Two of them are scans and one is not.** `so299` carries a real text layer, so the
constituencies, halqas and villages below are machine-extracted and verified against the
notification's own declared counts — 22, 9, 10, 9, 9, 21, 7, 13, totalling 100 — and the
script refuses to write anything if that check fails. `so1899` and `so1879` are images of
printed pages with no text layer at all, so the member names in `MEMBERS` were read off
the rendered page by eye. That is a transcription, and it is marked as one: a name here
can be wrong in a way the delimitation data cannot.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAZETTE = ROOT / "docs" / "sources" / "so299.pdf"
OUT = ROOT / "supabase" / "seed" / "006_constituencies.sql"

# The notification lists districts in this order and declares a count for each; the
# parse is rejected unless the rows segment to exactly these.
DECLARED = [
    ("Leh", 22), ("Sham", 9), ("Changthang", 10), ("Zanskar", 9),
    ("Nubra", 9), ("Kargil", 21), ("Drass", 7), ("Sankoo", 13),
]

# Members declared elected, from so1899 Order 93 of 8 December 2026 — Annexure II (Drass),
# III (Kargil), VI (Sankoo), VIII (Zanskar). Only the four councils whose villages this
# app serves; Leh, Sham, Changthang and Nubra are in the same document and are left out
# because nothing in `geo_units` sits in them.
#
# **Transcribed from a scan by eye.** The annexures have no text layer. Party wording is
# the Gazette's own — it prints "Independent", not "IND".
#
# A seat absent from this table has no member. Kargil's annexure runs 1-8 and then jumps
# to 12, so 9-Khangral, 10-Shakar and 11-Chiktan returned nobody: the council has
# twenty-one seats and eighteen members.
MEMBERS: dict[tuple[str, int], tuple[str, str]] = {
    ("Kargil", 1): ("Manzoor Ali", "INC"),
    ("Kargil", 2): ("Feroz Ahmad", "Independent"),
    ("Kargil", 3): ("Ishrat Fatima", "Independent"),
    ("Kargil", 4): ("Nasreen Fatima", "JKNC"),
    ("Kargil", 5): ("Ghulam Mehdi", "INC"),
    ("Kargil", 6): ("Mohd Ali Chandan", "BJP"),
    ("Kargil", 7): ("Sayeeda Banoo", "INC"),
    ("Kargil", 8): ("Haji Mohd Ali", "INC"),
    ("Kargil", 12): ("Tsewang Norboo", "BJP"),
    ("Kargil", 13): ("Ali Murtaza", "Independent"),
    ("Kargil", 14): ("Zahra Banoo", "Independent"),
    ("Kargil", 15): ("Zakir Hussain", "Independent"),
    ("Kargil", 16): ("Gh. Mohd", "Independent"),
    ("Kargil", 17): ("Nasir Hussain Munshi", "Independent"),
    ("Kargil", 18): ("Mohd Asgar", "Independent"),
    ("Kargil", 19): ("Najma Banoo", "INC"),
    ("Kargil", 20): ("Sakina Solehey", "Independent"),
    ("Kargil", 21): ("Hakima Banoo", "INC"),

    ("Drass", 1): ("Ms. Shugufta Shabnam", "JKNC"),
    ("Drass", 2): ("Mr. Mustafa Haji", "INC"),
    ("Drass", 3): ("Mr. Iftikhar Hussain", "INC"),
    ("Drass", 4): ("Ms. Rashida Banoo", "JKNC"),
    ("Drass", 5): ("Mr. Idrees Ahamd", "INC"),
    ("Drass", 6): ("Mr. Abdul Wahid", "JKNC"),
    ("Drass", 7): ("Dr. Tasmiya Wahid", "INC"),

    ("Sankoo", 1): ("Ghulam Abass Wazir", "INC"),
    ("Sankoo", 2): ("Tawlib Hussain", "INC"),
    ("Sankoo", 3): ("Mohd Jaffer Akhon", "BJP"),
    ("Sankoo", 4): ("Dr. Jaffer Akhoon", "BJP"),
    ("Sankoo", 5): ("Bashir Ahmad", "Independent"),
    ("Sankoo", 6): ("Haleema", "Independent"),
    ("Sankoo", 7): ("Kharun Nissa", "BJP"),
    ("Sankoo", 8): ("Aga Ainul Huda", "Independent"),
    ("Sankoo", 9): ("Mohd Ilyas", "Independent"),
    ("Sankoo", 10): ("Halima Baigum", "Independent"),
    ("Sankoo", 11): ("Khatija Banoo", "Independent"),
    ("Sankoo", 12): ("Shamsia Khatoon", "Independent"),
    ("Sankoo", 13): ("Syed Jamal", "INC"),

    ("Zanskar", 1): ("Punchok Tashi", "Independent"),
    ("Zanskar", 2): ("Stenzin Nawang", "BJP"),
    ("Zanskar", 3): ("Lobzang Tsephel", "Independent"),
    ("Zanskar", 4): ("Eashay Dolma", "BJP"),
    ("Zanskar", 5): ("Padma Angmo", "BJP"),
    ("Zanskar", 6): ("Stanzin Lakpa", "BJP"),
    ("Zanskar", 7): ("Nawang Tashi", "BJP"),
    ("Zanskar", 8): ("Stanzin Ladon", "BJP"),
    ("Zanskar", 9): ("Lobzang Namgail", "BJP"),
}

# Seats reserved for women, from so1879 Order 546 of 6 November 2026 — the State Election
# Commission's own table, allotted by draw of lots under Rule 3(6). Also a scan, also
# transcribed by eye. Thirty-six of the hundred.
RESERVED: dict[str, set[int]] = {
    "Leh": {1, 3, 5, 9, 10, 15, 17, 18},
    "Sham": {1, 2, 9},
    "Nubra": {1, 6, 7},
    "Changthang": {2, 6, 8, 9},
    "Kargil": {3, 4, 7, 14, 19, 20, 21},
    "Drass": {1, 4, 7},
    "Zanskar": {4, 5, 8},
    "Sankoo": {6, 7, 10, 11, 12},
}

# The Gazette and the revenue spreadsheet spell a third of these places differently, and
# a name-only join drops the difference in silence — a villager in any of them opens the
# directory to no councillor at all. Gazette spelling on the left, `geo_units` on the
# right. Each pair was confirmed by block rather than by resemblance: every lotchum-block
# village in `geo_units` is one of seat 7's, every shargole-block one is seat 6's, and so
# on, so these are variants of one settlement and not guesses at a likeness.
#
# "Lamso/Sandoo" is one place in `geo_units`, Lamsu-Sando, so both halves point at it.
# `Ating'` really does carry a trailing apostrophe in the revenue spreadsheet.
ALIASES: dict[str, str] = {
    "Karkith": "Karkit",
    "Latoo": "Lato (Fultuks)",
    "Shelikchay": "Shilkchey",
    "Chuliskambo": "Chuliskamboo",
    "Drakait": "Darket",
    "Nunumchay": "Nunemchay",
    "Karith": "Karit",
    "Skamboo": "Skambo",
    "Samrah": "Samra",
    "Phoo": "Foker Phoo",
    "Lalung": "Lalong",
    "Lamso": "Lamsu-Sando",
    "Sandoo": "Lamsu-Sando",
    "Y. Kharboo": "Youkm Kharboo",
    "Mulbak": "Mulbekh",
    "Lotchum": "Lochum",

    # Drass.
    "Matayeen": "Matayan",
    "Mushkoo": "Muskoo",
    "Murd Bagh": "Murad Bagh",
    "Troungjun": "Tronjon",
    "Rambirpura": "Rambirpora",
    "Throngus": "Throngos",

    # Sankoo.
    "Karchay Khar": "Kachay Khar",
    "Khandi": "Taiket/Khandi",
    "Nakma Kusar": "Nakma Kussar",
    "Thasgam Thuina": "Thasgam",
    "Achambore": "Achambor",
    "Gialing": "Galing",
    "Kochick": "Khochik",
    "Khawos": "Khows",
    "Purtikchay": "Purtichey",
    "Tai- Suru": "Tia-Suru",
    "G.M. Pore": "Gundmangal Pore",
    "Saliskote": "Saliskore",

    # Zanskar.
    "Ufti-Pipiting": "Upt Pipiting",
    "Rukruk": "Ruk-Ruk",
    "Salapi Gyapaq": "Salapi/Gapak",
    "Stongday Kumi": "Stongday Kumik",
    "Icher": "Itcher",
    "Raru Money": "Raru-Monay",
    "Shun Shaday": "Shun-Shaday",
    "Kargiak": "Kargak",
    "Himiling": "Hemiling",
    "Ramila Skyagam": "Remala/Skagam",
    "Rantaksha": "Ranthaksha",
    "Ating": "Ating'",
    "Lamirijing": "Lamiriging",
    "Tacha Khazar": "Tacha Khasar",
}

SOURCE = ("Ladakh Gazette (Extraordinary): S.O. 299 of 05.11.2026 (delimitation); "
          "members from Order 93 of 08.12.2026, transcribed from the scanned annexure. "
          "Both in docs/sources/.")


def rows_from_gazette() -> list[dict]:
    try:
        import pymupdf
    except ImportError:
        sys.exit("pymupdf is needed to read the Gazette: pip install pymupdf")

    doc = pymupdf.open(GAZETTE)
    squash = lambda s: re.sub(r"\s+", " ", s or "").strip()

    rows: list[dict] = []
    for page in doc:
        for table in page.find_tables().tables:
            for raw in table.extract():
                cells = [squash(c) for c in raw]
                if len(cells) < 4 or not re.fullmatch(r"\d+", cells[0]):
                    continue
                rows.append({"number": int(cells[0]), "name": cells[1],
                             "halqas": cells[2], "villages": cells[3]})
    return rows


def segment(rows: list[dict]) -> list[list[dict]]:
    """Split the flat row list where the constituency number restarts at 1."""
    out: list[list[dict]] = []
    current: list[dict] = []
    for row in rows:
        if row["number"] == 1 and current:
            out.append(current)
            current = []
        current.append(row)
    if current:
        out.append(current)
    return out


def split_list(value: str) -> list[str]:
    """`'Sapi, Batambis'` -> `['Sapi', 'Batambis']`, dropping empties and duplicates."""
    seen: list[str] = []
    for part in re.split(r"[,/]", value):
        name = part.strip(" .;")
        if name and name.lower() not in {s.lower() for s in seen}:
            seen.append(name)
    return seen


def sql(value) -> str:
    if value is None:
        return "null"
    return "'" + str(value).replace("'", "''") + "'"


def main() -> int:
    if not GAZETTE.exists():
        sys.exit(f"missing {GAZETTE} — the Gazette PDFs live in docs/sources/")

    segments = segment(rows_from_gazette())
    sizes = [len(s) for s in segments]
    expected = [count for _, count in DECLARED]

    if sizes != expected:
        sys.exit(
            "the parse does not match the notification's own declared counts.\n"
            f"  declared: {expected}\n  parsed:   {sizes}\n"
            "Refusing to write a seed that disagrees with its source.")

    districts = [
        (name, segments[i]) for i, (name, _) in enumerate(DECLARED)
    ]

    seats, halqas, villages = [], [], []
    for district, rows in districts:
        council = f"LAHDC {district}"
        for row in rows:
            who, party = MEMBERS.get((district, row["number"]), (None, None))
            reserved = row["number"] in RESERVED.get(district, set())
            seats.append((council, row["number"], row["name"], reserved, who, party))
            for halqa in split_list(row["halqas"]):
                kind = "municipal_ward" if re.match(r"(?i)ward\b", halqa) else "panchayat"
                halqas.append((council, row["number"], halqa, kind))
            # Villages, plus the halqa names — a halqa named for a place contains that
            # place. The delimitation lists Gongma Minjee, Chanigund and Badgam only in
            # the halqa column, and those three are in `geo_units` as villages precisely
            # because residents name them as home. Matching halqa names too is what keeps
            # a Gongma Minjee resident from having no councillor. Halqa names that are not
            # places — "Ward 14", "Pashkum B" — match no geo unit and fall away.
            named = split_list(row["villages"]) + split_list(row["halqas"])
            seen: set[str] = set()
            for village in named:
                # The Gazette's spelling is the one printed; `geo_units` is what the app
                # has to match against, and for a third of them they differ.
                village = ALIASES.get(village, village)
                if village.lower() in seen:
                    continue
                seen.add(village.lower())
                villages.append((council, row["number"], village))

    held = sum(1 for s in seats if s[4])
    reserved_total = sum(1 for s in seats if s[3])
    lines = [
        "-- The eight Ladakh hill councils, their constituencies, halqas and villages.",
        "--",
        "-- GENERATED by scripts/gen-constituency-seed.py from docs/sources/so299.pdf.",
        "-- Do not hand-edit: correct the generator or the member table inside it.",
        "--",
        f"-- {len(seats)} constituencies across {len(DECLARED)} councils, "
        f"{len(halqas)} halqas and wards, {len(villages)} village entries.",
        f"-- {held} members are named and {reserved_total} seats are reserved for women. Members",
        "-- cover the four councils whose villages this app serves —",
        "-- serves — Kargil, Drass, Sankoo and Zanskar. Seats with no member really have",
        "-- none: Kargil's annexure runs 1-8 and resumes at 12, so three seats returned",
        "-- nobody, and the council has twenty-one seats and eighteen members.",
        "--",
        "-- Villages are matched to `geo_units` by name AND district: a name alone is not",
        "-- an identity, and there are two Choskore. A name matching nothing is left",
        "-- unmapped rather than guessed into a near neighbour.",
        "",
        f"with src as (select {sql(SOURCE)}::text as s),",
        "seat(council, number, name, women, who, party) as (values",
    ]
    lines.append(",\n".join(
        f"  ({sql(c)}, {n}, {sql(nm)}, {str(rw).lower()}, {sql(w)}, {sql(p)})"
        for c, n, nm, rw, w, p in seats))
    lines += [
        ")",
        "insert into constituencies (council, number, name, reserved_for_women,"
        " councillor_name, councillor_party, source)",
        "select seat.council, seat.number::smallint, seat.name, seat.women,"
        " seat.who, seat.party, src.s",
        "  from seat, src",
        "on conflict (council, number) do update set",
        "  name = excluded.name,",
        "  reserved_for_women = excluded.reserved_for_women,",
        "  councillor_name = excluded.councillor_name,",
        "  councillor_party = excluded.councillor_party,",
        "  source = excluded.source, updated_at = now();",
        "",
        "-- Panchayat halqas and municipal wards, as the delimitation groups them.",
        "with h(council, seat_number, name, kind) as (values",
    ]
    lines.append(",\n".join(
        f"  ({sql(c)}, {n}, {sql(nm)}, {sql(k)})" for c, n, nm, k in halqas))
    lines += [
        ")",
        "insert into halqas (constituency_id, name, kind)",
        "select c.id, h.name, h.kind::halqa_kind from h",
        "  join constituencies c on c.council = h.council and c.number = h.seat_number",
        "on conflict (constituency_id, name) do update set kind = excluded.kind;",
        "",
        "-- Villages to seats. `halqa_id` is filled only where a halqa carries the same",
        "-- name as the village; the delimitation does not otherwise say which halqa",
        "-- within a seat a given village belongs to.",
        "with v(council, seat_number, village) as (values",
    ]
    lines.append(",\n".join(
        f"  ({sql(c)}, {n}, {sql(vn)})" for c, n, vn in villages))
    lines += [
        ")",
        "insert into constituency_villages (constituency_id, geo_unit_id, halqa_id)",
        "select c.id, g.id,",
        "       (select h.id from halqas h",
        "         where h.constituency_id = c.id",
        "           and lower(btrim(h.name)) = lower(btrim(v.village))",
        "         limit 1)",
        "  from v",
        "  join constituencies c on c.council = v.council and c.number = v.seat_number",
        "  join geo_units g on lower(btrim(g.name_en)) = lower(btrim(v.village))",
        "                  and g.type in ('village', 'town')",
        "                  -- A name alone is not an identity. There are two Choskore,",
        "                  -- one in Kargil and one in Sankoo, and matching on the name",
        "                  -- put both of them in both councils. The village's own",
        "                  -- district decides, and it is already in the ltree path.",
        "                  and lower(subpath(g.path, 1, 1)::text)",
        "                      = lower(replace(v.council, 'LAHDC ', ''))",
        "on conflict (constituency_id, geo_unit_id) do update",
        "  set halqa_id = coalesce(excluded.halqa_id, constituency_villages.halqa_id);",
        "",
    ]

    OUT.write_text("\n".join(lines), encoding="utf8")
    print(f"{OUT.relative_to(ROOT)}")
    print(f"  {len(seats)} constituencies, {held} with a member")
    print(f"  {len(halqas)} halqas and wards, {len(villages)} village entries")
    for name, count in DECLARED:
        named = sum(1 for (d, _), _ in MEMBERS.items() if d == name)
        print(f"    {name:<12} {count:>3} seats, {named:>3} members transcribed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
