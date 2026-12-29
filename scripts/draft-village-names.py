#!/usr/bin/env python3
"""Seed `geo_units.name_ur_draft` with a transliteration of every village name.

    python scripts/draft-village-names.py            # SQL to stdout
    python scripts/draft-village-names.py --file x.sql

`name_ur` is null for all 129 villages and all 15 blocks, so an Urdu reader walks the
list that sets their tenancy in Latin script. These are the drafts a reviewer corrects
in the admin panel's Names tab; they are written to `name_ur_draft` and the app never
reads them. See migration 20261229140000 for why that separation is not optional.

**These are transliterations, not translations, and several are genuinely uncertain.**
The names are Purgi, Balti, Zanskari and Ladakhi, and Urdu's script makes distinctions
the Latin spelling in the revenue spreadsheet does not record — chiefly whether an
aspirated consonant is the Tibetan one (کھ, تھ, پھ) or the Arabic-derived letter (خ),
and which long vowel an "oo" or "ee" stands for. Where the spreadsheet itself carries
two spellings separated by a slash, both halves are transliterated and the slash kept:
that is a real alias, documented in gen-constituency-seed.py's ALIASES, not a typo.

The ones to look at hardest are listed in `UNSURE`, which the panel marks.

A name is a guess until somebody who reads the script says otherwise. That is the whole
reason this writes to a draft column.
"""
from __future__ import annotations

import argparse
import pathlib
import sys

# village (as spelled in geo_units.name_en) -> Urdu draft
DRAFTS: dict[str, str] = {
    # Bhimbat block
    "Bhimbat": "بھمبٹ", "Chowkiyal": "چوکیال", "Gindiyal": "گندیال",
    "Jusgund": "جسگند", "Kharboo": "کھربو", "Shimsha": "شمشہ",
    "Thasgam": "تھسگم", "Throngos": "تھرونگوس", "Youlboo": "یولبو",
    # Drass
    "Botokul": "بوتوکل", "Goshan": "گوشان", "Haripora": "ہری پورہ",
    "Holiyal": "ہولیال", "Matayan": "متیان", "Murad Bagh": "مراد باغ",
    "Muskoo": "مشکو", "Pandrass": "پنڈراس", "Rambirpora": "رامبیر پورہ",
    "Tronjon": "ترونجن",
    # Kargil block
    "Badgam": "بڈگام", "Batambis": "بٹمبس", "Chanigund": "چانی گند",
    "Choskore": "چوسکورے", "Chuliskamboo": "چلس کمبو", "Gongma Minjee": "گونگما منجی",
    "Hardass": "ہردس", "Kaksar": "کاکسر", "Karkit": "کرکت",
    "Lato (Fultuks)": "لاتو (فلتکس)", "Minjee": "منجی", "Sapi": "سپی",
    "Shilkchey": "شلکچے",
    # Lochum / Pashkum
    "Darket": "درکت", "Karit": "کرت", "Kukstay": "کُکستے", "Lochum": "لوچم",
    "Nunemchay": "نونم چے", "Skambo": "سکمبو", "Tacha": "تاچہ", "Pashkum": "پشکم",
    # Shakar-Chiktan
    "Bodh Kharboo": "بودھ کھربو", "Chiktan": "چکتن", "Hagnis": "ہگنس",
    "Haniskote": "ہنس کوٹ", "Kokshow": "کوکشو", "Lamsu-Sando": "لمسو-سندو",
    "Samra": "سمرا", "Sanjak": "سنجک", "Shakar": "شکر", "Stakchay": "ستکچے",
    "Youkm Kharboo": "یوکم کھربو",
    # Shargole
    "Foker Phoo": "فوکر پھو", "Karamba": "کرمبا", "Khachay": "کھچے",
    "Mulbekh": "مولبیکھ", "Shargole": "شرگولے", "Tingdoo": "ٹنگڈو", "Wakha": "وکھا",
    # Soudh / Aryan belt
    "Akchamal": "اکچمل", "Apati": "اپاتی", "Barchay": "برچے",
    "Chulichan": "چولی چن", "Darchiks": "درچکس", "Garkone": "گرکون",
    "Lalong": "لالونگ", "Silmo": "سلمو", "Tumail": "تومیل", "Yourbaltak": "یوربلتک",
    # Barsoo
    "Barsoo": "بارسو", "Bartoo": "بارٹو", "Itchoo": "اچھو",
    "Kachay Khar": "کچے کھر", "Shargandi": "شرگندی", "Taiket/Khandi": "تائیکت/کھنڈی",
    # Sankoo
    "Faroona": "فرونہ", "Lankarchay": "لنکرچے", "Nakma Kussar": "نکما کُسر",
    "Sangrah": "سنگرہ", "Stakpa": "ستکپا", "Thangdumbur": "تھنگ دمبر",
    "Umba": "امبا",
    # Suru / Panikhar
    "Achambor": "اچمبور", "Galing": "گالنگ", "Kargee": "کرگی",
    "Karpokhar": "کرپوکھر", "Khochik": "کھوچک", "Khows": "کھوس",
    "Namsuru": "نمسورو", "Panikhar": "پانی کھر", "Parkachik": "پرکاچک",
    "Printee": "پرنٹی", "Purtichey": "پرتی چے", "Tangole": "تنگولے",
    "Thulus Pursa": "تھلس پرسا", "Tia-Suru": "تیا-سورو", "Youljuk": "یولجک",
    # Trespone
    "Gundmangal Pore": "گند منگل پورے", "Kanoor": "کنور", "Saliskore": "سلس کورے",
    "Tambis": "تمبس", "Trespone": "ترسپون",
    # Zanskar
    "Abran": "ابران", "Akshow": "اکشو", "Ating'": "اٹنگ", "Hemiling": "ہیملنگ",
    "Karsha": "کرشا", "Lamiriging": "لمیرگنگ", "Phay": "پھے", "Rangdum": "رنگدم",
    "Ranthaksha": "رنتھکشا", "Remala/Skagam": "رمالہ/سکگم",
    "Tacha Khasar": "تاچہ کھسر", "Tongri": "تونگری",
    "Cha": "چہ", "Itcher": "اچھر", "Kargak": "کرگک", "Pipcha": "پپچہ",
    "Raru-Monay": "رارو-مونے", "Shun-Shaday": "شن-شدے", "Testa": "تیستا",
    "Padum": "پدم", "Ruk-Ruk": "رک-رک", "Salapi/Gapak": "سلاپی/گپک",
    "Sani": "سانی", "Stongday Kumik": "ستونگدے کمک",
    "Upt Pipiting": "اپت پپتنگ", "Zangla": "زنگلا",

    # Blocks whose name is not also a village's. The rest are covered above — a block
    # and its headquarters village usually share a name, which is why the update
    # matches on `name_en` across both levels rather than villages alone.
    "Drass": "دراس", "Kargil": "کرگل", "Lotchum": "لوچم", "Lungnak": "لنگنک",
    "Sankoo": "سنکو", "Shakar-Chiktan": "شکر-چکتن", "Soudh": "سود",
    "Taisuru": "تائی سورو", "Zanskar": "زنسکار",
    # TSG is an abbreviation in the revenue spreadsheet, not a name anybody says. Left
    # for the reviewer to replace with whatever it stands for rather than transliterated
    # letter by letter into something unreadable.
}

#: Drafts where the Latin spelling genuinely underdetermines the Urdu, so a reviewer
#: should look at these before the rest. Not a confidence score — a list of the specific
#: choices that were made without evidence.
UNSURE: dict[str, str] = {
    "Throngos": "whether the ر carries a vowel; تھرونگوس or تھرنگوس",
    "Jusgund": "ج or ژ, and whether the final is گند or گنڈ",
    "Itchoo": "aspirated چھ or plain چ",
    "Itcher": "same question as Itchoo, and they may not match",
    "Mulbekh": "final کھ or خ — the Tibetan aspirate against the Arabic letter",
    "Kukstay": "the u is marked with a damma here and nowhere else; may not be wanted",
    "Ating'": "the apostrophe is in the source spelling and is dropped here",
    "Taiket/Khandi": "two names in one row; both transliterated, slash kept",
    "Remala/Skagam": "as above",
    "Salapi/Gapak": "as above",
    "Lato (Fultuks)": "the parenthetical is a revenue qualifier, transliterated not translated",
    "Haniskote": "کوٹ assumes the Hindi/Urdu 'kot'; may be کوتے locally",
    "Rambirpora": "پورہ follows Kashmiri usage; Ladakhi spellings vary",
    "Kargil": "کرگل or کارگل — both are written; the district's own usage should win",
    "Soudh": "سود or سودھ, depending on whether the h is aspirated",
    "Zanskar": "زنسکار or زنگسکار",
}


def quote(text: str) -> str:
    return "'" + text.replace("'", "''") + "'"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", help="write the SQL here instead of stdout")
    args = ap.parse_args()

    pairs = ",\n  ".join(f"({quote(en)}, {quote(ur)})" for en, ur in sorted(DRAFTS.items()))
    sql = f"""-- Generated by scripts/draft-village-names.py. Drafts only; see that file.
update geo_units g
   set name_ur_draft = d.ur
  from (values
  {pairs}
) as d(en, ur)
 where g.name_en = d.en
   and g.type in ('village', 'block', 'town');

select count(*) as drafted from geo_units where name_ur_draft is not null;
"""

    if args.file:
        pathlib.Path(args.file).write_text(sql, encoding="utf8", newline="\n")
    else:
        sys.stdout.write(sql)

    print(f"  {len(DRAFTS)} drafts, {len(UNSURE)} flagged as uncertain", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
