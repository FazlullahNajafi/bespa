/**
 * Keep a number reading left to right inside right-to-left text.
 *
 * Urdu lays the screen out right to left, and the Unicode bidi algorithm treats a
 * leading minus, a degree sign and a slash as *neutral* — they take their direction
 * from whatever surrounds them. In an Urdu paragraph that puts them on the wrong end:
 * −14° is drawn as `14°-`, which a reader does not see as a broken minus. They see
 * fourteen above freezing on a day that is fourteen below.
 *
 * The isolate characters say "this run is left-to-right, and does not take part in the
 * surrounding order". U+2066 opens it, U+2069 closes it. They are formatting
 * characters: zero width, never drawn, and inert in a left-to-right language, so this
 * costs English nothing.
 *
 * Reach for it wherever a value carries a sign, a unit or a separator — a temperature,
 * a range, a plate, a time. A bare unsigned number does not need it: digits are
 * strongly left-to-right on their own.
 */
export function ltr(value: string | number): string {
  return `\u2066${value}\u2069`;
}
