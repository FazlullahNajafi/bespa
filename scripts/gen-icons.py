#!/usr/bin/env python3
"""Generate src/components/icon.tsx from Google's Material Symbols.

    python scripts/gen-icons.py

The icons used to be the design export's own line set
(`design/bespa_design/design-system.jsx`). They were handsome and they were wrong for
the job: the set had no calendar, so the Calendar tab was drawn with a FLAG, and its
`car` is a shape nobody in Kargil reads as a shared van. Spec 08.6 leans on icons for
readers who do not read easily, and an icon that means something else is worse there
than anywhere — a reader who cannot check the label against the picture has only the
picture.

Material Symbols are drawn by people who do this full time, cover what we need, and are
Apache-2.0. **Only the paths we name are copied in**, so the app carries about 50 path
strings and no icon font: `@material-symbols/svg-400` is a devDependency and never
reaches a phone. That matters here — an icon font is a few hundred KB whether a screen
uses one glyph or all of them.

Two shapes come out, because the two sources draw differently:

  * Material: a FILLED path on a `0 -960 960 960` viewBox. No stroke.
  * Bespoke: the design's STROKED path on `0 0 24 24`, `fill="none"`.

Three are bespoke and stay that way. Material has `mosque`, but nothing for an
imambargah or a khanqah, and drawing all three as the same mosque would tell a reader
in Kargil that they are the same building. There is no steering wheel either. A wrong
icon is worse than a plain one, so these keep the drawings made for them.
"""
from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SYMBOLS = ROOT / "node_modules" / "@material-symbols" / "svg-400" / "outlined"
TARGET = ROOT / "src" / "components" / "icon.tsx"

# Our name -> the Material Symbols file. Where the two disagree, ours is the name the
# screens already use and renaming 60 call sites to gain nothing is not an improvement.
MATERIAL = {
    "mountain": "landscape",
    "bell": "notifications",
    "people": "group",
    # The transport tab is shared taxis and vans, not a private car.
    "car": "local_taxi",
    "bus": "directions_bus",
    "spark": "celebration",
    "chat": "chat_bubble",
    "image": "image",
    "cloud": "cloud",
    "settings": "settings",
    "phone": "call",
    "search": "search",
    "plus": "add",
    "arrow": "arrow_forward",
    "back": "arrow_back",
    "heart": "favorite",
    "send": "send",
    "pin": "location_on",
    "sun": "light_mode",
    "moon": "dark_mode",
    "home": "home",
    "flag": "flag",
    # Filled, for Muharram. An outlined flag reads as "report this" or a golf pin; the
    # alams that stand on every roof and at every chowk through the month are solid
    # black cloth, and an outline of one is not the same picture.
    "flag-filled": "flag-fill",
    # The one the set never had, and the reason the Calendar tab flew a flag.
    "calendar": "calendar_month",
    "file": "description",
    "seat": "event_seat",
    "window-seat": "airline_seat_recline_normal",
    "clock": "schedule",
    "locate": "my_location",
    "user": "person",
    "edit": "edit",
    "globe": "language",
    "shield": "shield",
    "chevron": "chevron_right",
    "logout": "logout",
    "camera": "photo_camera",
    "close": "close",
    "rain": "rainy",
    "snow": "weather_snowy",
    "circle-outline": "radio_button_unchecked",
    "check": "check",
    "lock": "lock",
    "town": "location_city",
    "book": "menu_book",
    "bricks": "foundation",
    "share": "share",
    "mosque": "mosque",
    "hospital": "local_hospital",
    "office": "corporate_fare",
    "bank": "account_balance",
    "water": "water_drop",
    "market": "storefront",
    "sports": "sports_soccer",
}

# Glyphs that point somewhere, and so must be mirrored in a right-to-left layout.
#
# `react-native-svg` does not mirror with the layout — only the boxes around it move —
# so a back arrow in Urdu kept pointing the way it does in English, which is forward.
# `BackLink` flipped its own and nothing else did: the nine `chevron` drill-downs in
# lists all pointed the wrong way, and a chevron is the one glyph in a row that says
# which way it opens.
#
# Doing it in `Icon` rather than at each call site is the point. Every one of those nine
# was a place someone had to remember, and nine out of ten of them did not.
MIRROR_IN_RTL = {"back", "arrow", "chevron", "send", "logout"}

# Kept from the design export: Material has no honest equivalent, and a near-miss here
# misinforms rather than merely disappoints.
BESPOKE = {
    "imambargah": '<><Path d="M3.5 20h17" {...p}/><Rect x="5" y="11.5" width="14" height="8.5" rx="1.4" {...p}/><Path d="M12 11.5V4.5" {...p}/><Path d="M12 5h4.5l-1.6 1.9L16.5 8.8H12" {...p}/></>',
    "khanqah": '<><Path d="M3.5 20h17" {...p}/><Path d="M12 3.5l4.5 4.3h-9L12 3.5z" {...p}/><Path d="M12 7.8l7 5.2H5l7-5.2z" {...p}/><Path d="M7.5 13v7h9v-7" {...p}/></>',
    "steering": '<><Circle cx="12" cy="12" r="8" {...p}/><Circle cx="12" cy="12" r="2.6" {...p}/><Path d="M4.2 11.2h5.2M14.6 11.2h5.2M12 14.6V20" {...p}/></>',
}

HEADER = '''import type { ComponentProps } from 'react';
import { I18nManager, View, type ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Google's Material Symbols (Apache-2.0), plus three drawings Material has no answer for.
 *
 * GENERATED by `scripts/gen-icons.py` — edit that, not this.
 *
 * Only the paths named there are copied in, so there is no icon font in the bundle:
 * `@material-symbols/svg-400` is a devDependency and never reaches a phone.
 *
 * **Two kinds, drawn differently.** Material glyphs are filled paths on a
 * `0 -960 960 960` viewBox; the bespoke three are the design's stroked paths on
 * `0 0 24 24`. `strokeWidth` therefore applies to the bespoke three and is ignored by
 * the rest, which is why it is still accepted rather than removed.
 *
 * Nothing inherits colour: React Native has no `currentColor`, so callers pass `color`.
 */

type IconProps = {
  name: IconName;
  size?: number;
  /**
   * Required: there is no `currentColor` in React Native.
   *
   * `ColorValue` rather than `string` so a caller can pass React Navigation's tab tint or
   * a `PlatformColor` straight through; both are opaque objects, not strings.
   */
  color: ColorValue;
  /** Bespoke icons only; Material glyphs are filled and ignore it. */
  strokeWidth?: number;
  /**
   * Leave unset for the common case. Spec 08.6 pairs every category icon with a word, so
   * the icon is usually decorative and announcing it would just repeat the adjacent label.
   * Set it only when an icon carries meaning no nearby text does.
   */
  label?: string;
};

type Stroke = Pick<
  ComponentProps<typeof Path>,
  'fill' | 'stroke' | 'strokeWidth' | 'strokeLinecap' | 'strokeLinejoin'
>;

/** Material Symbols: one filled path each, on their own viewBox. */
const filled = (fill: ColorValue) => ({
'''

MIDDLE = '''});

/** The design's own, stroked. */
const stroked = (p: Stroke) => ({
'''

FOOTER = '''});

const MATERIAL_BOX = '0 -960 960 960';
const BESPOKE_BOX = '0 0 24 24';

/** Glyphs that point somewhere; see `gen-icons.py`. */
const MIRROR_IN_RTL: ReadonlySet<string> = new Set(__MIRROR__);

export type IconName = keyof ReturnType<typeof filled> | keyof ReturnType<typeof stroked>;

export function Icon({ name, size = 22, color, strokeWidth = 1.7, label }: IconProps) {
  const material = filled(color);
  const bespoke = stroked({
    fill: 'none',
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  });

  const isMaterial = name in material;
  const glyph = isMaterial
    ? material[name as keyof typeof material]
    : bespoke[name as keyof typeof bespoke];

  // A pointing glyph points the other way in a mirrored layout, and `react-native-svg`
  // does not turn with it — only the boxes around it move.
  const flip = I18nManager.isRTL && MIRROR_IN_RTL.has(name);

  return (
    <View
      // `aria-hidden`, not `importantForAccessibility`: react-native-svg and
      // react-native-web forward unknown props straight to the DOM.
      aria-hidden={label ? undefined : true}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      style={flip ? { transform: [{ scaleX: -1 }] } : undefined}
    >
      <Svg width={size} height={size} viewBox={isMaterial ? MATERIAL_BOX : BESPOKE_BOX}>
        {glyph}
      </Svg>
    </View>
  );
}
'''


def paths_of(svg: str) -> list[str]:
    """Every `d` in the file. Material glyphs are usually one path, occasionally two."""
    return re.findall(r'<path[^>]*\sd="([^"]+)"', svg)


def main() -> int:
    if not SYMBOLS.is_dir():
        print(
            f"missing {SYMBOLS}\nrun: npm install --save-dev @material-symbols/svg-400",
            file=sys.stderr,
        )
        return 1

    lines = [HEADER]
    missing: list[str] = []

    for name, symbol in sorted(MATERIAL.items()):
        file = SYMBOLS / f"{symbol}.svg"
        if not file.is_file():
            missing.append(f"{name} -> {symbol}")
            continue
        ds = paths_of(file.read_text(encoding="utf8"))
        if not ds:
            missing.append(f"{name} -> {symbol} (no path)")
            continue
        drawn = "".join(f'<Path d="{d}" fill={{fill}}/>' for d in ds)
        key = f"'{name}'" if "-" in name else name
        lines.append(f"  {key}: (<>{drawn}</>),\n")

    lines.append(MIDDLE)
    for name, jsx in sorted(BESPOKE.items()):
        key = f"'{name}'" if "-" in name else name
        lines.append(f"  {key}: ({jsx}),\n")
    mirror = ", ".join(f"'{n}'" for n in sorted(MIRROR_IN_RTL))
    lines.append(FOOTER.replace("__MIRROR__", f"[{mirror}]"))

    if missing:
        print("not found in the symbol set:", file=sys.stderr)
        for m in missing:
            print(f"  {m}", file=sys.stderr)
        return 1

    TARGET.write_text("".join(lines), encoding="utf8", newline="\n")
    print(f"wrote {TARGET.relative_to(ROOT)}: "
          f"{len(MATERIAL)} Material + {len(BESPOKE)} bespoke")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
