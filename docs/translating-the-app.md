# Translating the app

672 strings, one spreadsheet, five columns. No account, no website, no sync step — the
sheet is the platform.

## Get the sheet

```bash
python scripts/i18n-export.py
```

Writes `i18n.csv` next to the project. Open it in Excel, Google Sheets or LibreOffice.

| column | |
|---|---|
| `key` | where the string lives in the app. **Do not edit.** |
| `english` | the string as it ships. **Do not edit** — English is the source. |
| `note` | plural rules, placeholders to keep, and which part of the app it is in |
| `ur` | Urdu |
| `bft-Latn` | Purgi, Latin transliteration |
| `bft-Arab` | Purgi, Perso-Arabic |
| `bft-Tibt` | Purgi, Tibetan script |

The three Purgi columns sit side by side because they are the same sentence written three
ways. Say it once in Purgi, then write it across — it is one translation and three
spellings, not three jobs.

## Three rules

**Leave a cell empty rather than guessing.** An empty cell ships the English string, which
is correct and readable. A wrong translation is neither, and nobody else here can catch
it.

**Keep anything in `{{double braces}}` exactly as it is.** `{{count}}` becomes a number
when the app draws it. Move it in the sentence if your grammar needs it elsewhere; do not
rename it or drop it. The import refuses a row that loses one, because "seats available"
with no number looks deliberate.

**Rows ending `_other` are the plural.** The row without it is used when the count is
exactly one. If a language needs different forms, say so and the bundle can carry more —
i18next supports the full set, English just happens to need two.

## Put it back

```bash
python scripts/i18n-import.py i18n.csv
python scripts/i18n-import.py i18n.csv --dry-run    # report, write nothing
python scripts/i18n-import.py i18n.csv --only ur    # one language
```

Writes `src/i18n/*.json`. It refuses the whole file rather than writing half of it if a
key has gone stale or a placeholder is missing, and names the line.

Re-running the export after new strings land keeps everything already translated and
leaves only the new rows empty, so this is safe to do as often as you like.

## Purgi in Perso-Arabic: the spellings we are using

Balti and Purgi have sounds the Urdu alphabet does not carry, and there is no standard
anyone can point to. These are the conventions the translator corrected into the sheet on
2026-12-15, written down so the same word is not spelled three ways across 690 strings.
They are observations from six corrections, not a grammar — correct them freely and this
list changes with them.

| | |
|---|---|
| Gemination takes a shadda | `اُجّو`, not `اُججو` |
| The *ts / tsh* sound is **ژ** | `ژھرچِک` for *tserchik*, not `تسیر…` |
| Final *-t* is **ت**, not **ٹ** | `ڈِگسیت` for *dig set* |
| Words spoken as one are written as one | `ڈِگسیت`, `پوبا` for *po ba* |
| The negation is **مید** | `… اِجازت مید`, not `مَت` |
| Short *ya-* stays short | `یرَنگ`, not `یارَنگ` |
| Short *i* in a closed syllable takes **ي** | `پھينگ` for *phing* |

**A correction to the Perso-Arabic often means the Latin is wrong too.** *Yinit rangyul*
turned out to be *Yinti rangyul*; the Arabic column is where it showed. Fix both when that
happens — the Latin is what renders on the phone today.

## Numbers, and why they are not in the sheet

The 2026-12-27 sheet came back with these at the bottom, under no key:

| | Purgi (Latin) | | Purgi (Latin) |
|---|---|---|---|
| One | Chik | Six | Truk |
| Two | Ngis | Seven | Rdun |
| Three | Sum | Eight | Rgyat |
| Four | Jbri | Nine | Rgu |
| Five | Ga | Ten | Rchu |

They are recorded here rather than in a bundle because **nothing in the app spells a
number out**. Seat numbers are drawn as digits (`rides.seatLabel` interpolates
`{{number}}`), and every count goes through `{{count}}` — "3 seats available" is three
in any of the five languages, and a digit is the most widely readable thing on the
screen. Ten strings no screen asks for would be ten more rows for the next translator
to scroll past.

Kept because they will matter the day something reads a number aloud, or a seat is
labelled in words, and because the vocabulary is harder to collect again than to write
down.

## Save it as UTF-8

Excel offers **"CSV UTF-8 (Comma delimited)"**. Use that one. The plain "CSV" option turns
Arabic and Tibetan into question marks on the way out, and the damage is not visible until
after it is saved.

## What you can start today, and what has to wait

**`bft-Latn` works now.** DM Sans already draws Latin letters, so Purgi in transliteration
will render the moment you import it.

**It is set in italics, and that is on purpose.** Purgi in Latin script and English use
the same alphabet, so with the same type on both there is no way to tell, on screen,
which language you are looking at — and since most strings still fall back to English, no
way to tell what you have already translated from what you have not. The whole app leans
into italics once Purgi (Latin) is chosen, the untranslated English included: the italics
say which language you are in, not which strings are done.

That is settled, so do not translate around it. If a particular word or name reads badly
slanted, say which one — that is a question about the word, and worth hearing.

**`ur` renders properly, and not in the typeface you might want.** Urdu names no font
family at all, so Android resolves each glyph through its own fallback chain and draws
Urdu and Latin correctly in one line. That matters more than it sounds: a village's
English name, a registration plate and a phone number all appear on an Urdu screen, and a
bundled Urdu face has no Latin letters in it — Noto Nastaliq Urdu carries none of the 52.
The cost is that this is the system Naskh rather than Nastaliq. Getting true Nastaliq
needs a shared Text component that picks the face per string rather than per language,
across 59 files, and that has not been done.

**`bft-Tibt` will render as empty boxes until a Tibetan face is bundled.** DM Sans has no
Tibetan glyphs and React Native draws tofu rather than falling back when the family it
was given lacks one. Translate into that column anyway if you prefer — the strings are
safe in the sheet and in the bundle, and they will appear the day the font lands.

Urdu's right-to-left layout is already wired: `applyLanguage` flips `I18nManager` and
reports that a restart is needed, which the language screen will have to show.
