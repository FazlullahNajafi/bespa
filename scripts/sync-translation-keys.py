#!/usr/bin/env python3
"""Push `en.json` into `translation_keys`, so the website can list it and the database
can check it.

    python scripts/sync-translation-keys.py            # needs SUPABASE_URL + SUPABASE_SERVICE_KEY
    python scripts/sync-translation-keys.py --dry-run

English is the source. The table is a mirror of it, and this is the only thing that
writes that mirror — `sync_translation_keys` is revoked from `anon` and
`authenticated`, so its caller must hold the secret key.

Two reasons the mirror has to exist rather than the browser simply importing
`en.json`:

  * **The database has to be able to refuse a bad translation.** A Purgi phrase that
    drops `{{count}}` renders "seats available" with no number, which looks deliberate
    and is unreadable. `i18n-import.py` refuses it; so must the website's path, or the
    website is the way in that skips the check. The check needs the English string.
  * **A key that leaves `en.json` must take its translations with it.** The cascade does
    that here. Left behind, they are strings no screen asks for, and the table drifts
    from the app in silence.

Run it after any change to `en.json`. Nothing breaks if you forget — a new key is
simply absent from the dashboard until you do.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EN = ROOT / "src" / "i18n" / "en.json"
NOTES = ROOT / "src" / "i18n" / "notes.json"   # optional, same shape as en.json
PLACEHOLDER = re.compile(r"\{\{(\w+)\}\}")


def flatten(node, prefix: str = "") -> dict[str, str]:
    out: dict[str, str] = {}
    for key, value in node.items():
        path = f"{prefix}{key}"
        if isinstance(value, dict):
            out.update(flatten(value, f"{path}."))
        else:
            out[path] = value
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="report, send nothing")
    args = ap.parse_args()

    english = flatten(json.loads(EN.read_text(encoding="utf8")))
    notes = flatten(json.loads(NOTES.read_text(encoding="utf8"))) if NOTES.exists() else {}

    rows = [
        {
            "key": key,
            "english": text,
            "note": notes.get(key),
            "placeholders": sorted(set(PLACEHOLDER.findall(text))),
        }
        for key, text in english.items()
    ]
    with_ph = sum(1 for r in rows if r["placeholders"])
    print(f"{len(rows)} keys, {with_ph} of them carrying a placeholder")

    if args.dry_run:
        print("dry run: nothing sent")
        return 0

    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_KEY")
    if not url or not key:
        print("set SUPABASE_URL and SUPABASE_SERVICE_KEY (the sb_secret_ one, which "
              "belongs in a shell and never in the repo)", file=sys.stderr)
        return 2

    body = json.dumps({"rows": rows}).encode("utf8")
    request = urllib.request.Request(
        f"{url.rstrip('/')}/rest/v1/rpc/sync_translation_keys",
        data=body,
        headers={
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            print(f"translation_keys now holds {response.read().decode('utf8').strip()}")
    except urllib.error.HTTPError as error:
        print(f"HTTP {error.code}: {error.read().decode('utf8', 'ignore')[:300]}",
              file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
