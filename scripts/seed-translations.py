#!/usr/bin/env python3
"""Load the bundled locale files into `translations`, so the dashboard shows them.

    python scripts/seed-translations.py            # writes the SQL to stdout
    python scripts/seed-translations.py --file x.sql

The translation dashboard reads the `translations` table. The app's translations have
always lived in `src/i18n/*.json`, put there by `i18n-import.py` from the translator's
spreadsheet — so on the day the dashboard was built it showed **Urdu at 0 of 827 while
826 were in fact done**. A translator opening it would have concluded nothing had been
translated and started again from the top, and the one thing worse than asking someone
to translate 827 strings is asking them to translate the same 827 twice.

This is the join between the two. It is not a migration: the JSON files are edited by a
generator and a person, and a seed that only ran once would drift the first time either
changed. Run it after `i18n-import.py`.

Rows are inserted with `updated_by` null, which is what distinguishes them — nobody
typed them here. The dashboard's own writes carry the editor's id.

**Existing rows are never overwritten.** Someone who corrected a phrase in the dashboard
has made the newer judgement; re-running this must not quietly put the spreadsheet's
older wording back over it.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
I18N = ROOT / "src" / "i18n"
LOCALES = ("ur", "bft-Latn", "bft-Arab", "bft-Tibt")


def flatten(node: dict, prefix: str = "") -> dict[str, str]:
    out: dict[str, str] = {}
    for key, value in node.items():
        full = f"{prefix}{key}"
        if isinstance(value, dict):
            out.update(flatten(value, f"{full}."))
        else:
            out[full] = value
    return out


def quote(text: str) -> str:
    return "'" + text.replace("'", "''") + "'"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", help="write the SQL here instead of stdout")
    args = ap.parse_args()

    english = flatten(json.loads((I18N / "en.json").read_text(encoding="utf8")))

    values: list[str] = []
    counts: dict[str, int] = {}
    for locale in LOCALES:
        path = I18N / f"{locale}.json"
        if not path.is_file():
            continue
        phrases = flatten(json.loads(path.read_text(encoding="utf8")))
        kept = 0
        for key, text in phrases.items():
            # A key the English bundle has dropped has no row to hang off.
            if key not in english:
                continue
            # A phrase identical to the English is a fallback someone left in place, not
            # a translation. Storing it would report work that has not been done.
            if text == english[key]:
                continue
            if not text.strip():
                continue
            values.append(f"({quote(key)}, {quote(locale)}, {quote(text)})")
            kept += 1
        counts[locale] = kept

    sql = (
        "insert into translations (key, locale, text) values\n"
        + ",\n".join(values)
        + "\non conflict (key, locale) do nothing;\n"
        "select locale, count(*) as rows from translations group by locale order by locale;\n"
    )

    if args.file:
        pathlib.Path(args.file).write_text(sql, encoding="utf8", newline="\n")
    else:
        sys.stdout.write(sql)

    for locale, n in counts.items():
        print(f"  {locale:10} {n:4} phrases", file=sys.stderr)
    print(f"  {'total':10} {len(values):4}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
