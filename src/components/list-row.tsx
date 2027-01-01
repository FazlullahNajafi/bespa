import type { ReactNode } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { fontFamily, layout, radius, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

type Props = {
  title: string;
  /**
   * An override for the title's own type, for the one case where the row has to be set
   * in something other than the app's current face: the language picker draws each
   * language's name in the face that language uses, so the slant on Purgi is visible
   * before it is chosen rather than after.
   */
  titleStyle?: StyleProp<TextStyle>;
  subtitle?: string;
  /**
   * Lines the subtitle may use before it is clipped. One by default, which keeps a long
   * list even; raise it where the subtitle is the explanation rather than a detail —
   * "Black, with green and red. Al…" tells a reader nothing.
   */
  subtitleLines?: number;
  /** Leading slot — an `Icon`, `Avatar`, or a number. Decorative; label the row instead. */
  leading?: ReactNode;
  /**
   * Shown at the end of the row, before the tick. For something that illustrates the
   * row rather than labels it — the Appearance screen's strip of a theme's colours.
   * `meta` is for a word; this is for anything else.
   */
  trailing?: ReactNode;
  /** Trailing text, e.g. a count or a time. */
  meta?: string;
  onPress?: () => void;
  /** Renders the selected treatment: tinted fill, accent border, and a check. */
  selected?: boolean;
  /** Shows a chevron, for a row that drills into another level. */
  drills?: boolean;
  accessibilityHint?: string;
};

/**
 * The selectable list row from the design's location picker, which is the pattern its
 * directory and services lists reuse.
 *
 * Two deliberate departures from the design, both spec 08:
 *   - it sets the title at 14pt and the subtitle at 12pt, against the design's 13.5 and
 *     10.5. Spec 08.2's scale stops at 12, and 10.5pt is not a size to read outdoors at
 *     3,000 m in glare, which is the condition spec 08.1 is written for.
 *   - it enforces the 44pt minimum target (spec 08.6). The design's 11pt padding lands
 *     just under it on a single-line row.
 *
 * Selection is never colour alone (spec 08.1): the tint and border are joined by a check
 * glyph, and the row reports `selected` to screen readers.
 */
export function ListRow({
  title,
  titleStyle,
  subtitle,
  subtitleLines = 1,
  leading,
  trailing,
  meta,
  onPress,
  selected = false,
  drills = false,
  accessibilityHint,
}: Props) {
  const colors = useColors();

  // Align to the LAYOUT's direction, not the text's. Left to itself, React Native aligns a
  // run of Arabic script to the right even inside an LTR screen, which strands a village's
  // Urdu name against the far edge while its English name sits at the left.
  const align = I18nManager.isRTL ? ('right' as const) : ('left' as const);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.base,
        {
          flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row',
          backgroundColor: selected ? colors.infoSurface : colors.surface,
          borderColor: selected ? colors.primary : colors.borderSoft,
          opacity: pressed && onPress ? 0.85 : 1,
        },
      ]}
    >
      {leading}

      <View style={styles.text}>
        <Text
          style={[
            type.bodySmall,
            styles.title,
            { color: colors.text, textAlign: align },
            titleStyle,
          ]}
          numberOfLines={2}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[type.caption, { color: colors.textSecondary, textAlign: align }]}
            numberOfLines={subtitleLines}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {trailing}

      {meta ? (
        <Text style={[type.caption, { color: colors.textSecondary }]} numberOfLines={1}>
          {meta}
        </Text>
      ) : null}

      {selected ? (
        <View style={[styles.check, { backgroundColor: colors.primary }]}>
          <Icon name="check" size={12} color={colors.onPrimary} strokeWidth={3} />
        </View>
      ) : drills ? (
        <Icon name="chevron" size={18} color={colors.textSecondary} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
/**
 * **In Urdu the row is laid out left to right, on purpose.**
 *
 * Android mirrors a `row` under `forceRTL`, which put the leading icon on the right and
 * the chevron on the left. That is the standard reading of RTL and it is not what was
 * wanted here: asked directly, the answer was that every icon should follow the Urdu
 * text, icons in list rows included — so the icon sits left and the chevron right, as
 * in English, while the text inside stays right-aligned.
 *
 * `row-reverse` is how that is said under a mirrored layout: it cancels the mirroring
 * for this row alone and leaves the rest of the app's direction untouched.
 */
  base: {
    // Set per render above; this is the left-to-right default.
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.tap,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.card,
    borderWidth: 1.5,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: fontFamily.semibold, fontWeight: '600' },
  check: {
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
