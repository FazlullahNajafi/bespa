import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { toHijri } from '@/lib/hijri';
import { fontFamily, lineFor, radius, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * The month, Gregorian with its Hijri day beneath (spec 05.3).
 *
 * **Written rather than installed.** `react-native-calendars` would give the grid and the
 * swiping for free, and it would also bring `lodash`, `recyclerlistview` and `xdate` onto
 * a 2 GB handset for what is forty-two cells and some arithmetic. The same trade that
 * removed the map: a dependency has to earn its weight, and here the thing it cannot give
 * is the only interesting part — two dates in one cell, the second of which is corrected
 * per district.
 *
 * **Both numbers in every cell, not a toggle.** Spec 05.1 wants a dual calendar, and a
 * calendar you have to switch to read is two calendars. The Hijri day is small and
 * beneath; the month name sits in the header, because repeating it in thirty cells is
 * noise.
 *
 * Colour is never the only signal (spec 08.1): a day with something on it carries a dot,
 * and today carries a ring as well as a tint.
 */

type Props = {
  month: Date;
  selected: Date;
  /** Days of this month carrying at least one event. */
  marked: Set<number>;
  /** The district's Hijri correction, in days. */
  offsetDays: number;
  onSelect: (date: Date) => void;
};

/** Monday-first: the week here starts on Monday and Friday is the day that matters. */
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export const MonthGrid = memo(function MonthGrid({
  month,
  selected,
  marked,
  offsetDays,
  onSelect,
}: Props) {
  const { t } = useTranslation();
  const colors = useColors();
  const today = new Date();

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  // How many blanks before the 1st, with the week starting on Monday.
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const leading = WEEKDAY_ORDER.indexOf(firstWeekday);

  const cells: (number | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  // Pad to whole weeks so the final row does not collapse to a different cell width.
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <View>
      <View style={styles.weekdays}>
        {WEEKDAY_ORDER.map((weekday) => (
          <Text
            key={weekday}
            style={[type.caption, styles.weekday, { color: colors.textSecondary }]}
            // A seventh of the width is enough for "Mon" and not for "جمعرات", which
            // ran straight over Friday beside it. Shrinking is the right loss here:
            // clipping a connected script mid-word breaks the joins and ellipsis eats
            // the letter that tells the two Jumu'a days apart.
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {t(`calendar.weekday.${weekday}`)}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((day, index) => {
          if (day === null) {
            // Keyed by position: blanks are interchangeable and never reorder.
            return <View key={`pad-${index}`} style={styles.cell} />;
          }

          const date = new Date(year, monthIndex, day);
          const hijri = toHijri(date, offsetDays);
          const isToday = sameDay(date, today);
          const isSelected = sameDay(date, selected);
          const hasEvent = marked.has(day);

          return (
            <Pressable
              key={day}
              onPress={() => onSelect(date)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${day} ${t('calendar.title')}, ${hijri.day}`}
              style={({ pressed }) => [
                styles.cell,
                styles.day,
                {
                  backgroundColor: isSelected ? colors.primary : 'transparent',
                  borderColor: isToday && !isSelected ? colors.primary : 'transparent',
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              {/* `numberOfLines={1}` on both, and it is not belt and braces. Caught on
                  the device: 8 December drew its Hijri day as "2" while the
                  accessibility tree said "27", because the two digits were being
                  wrapped and the second line fell outside a 52pt cell. A date that
                  silently loses a digit is worse than one that is merely cramped. */}
              <Text
                numberOfLines={1}
                style={[
                  type.bodySmall,
                  styles.gregorian,
                  { color: isSelected ? colors.onPrimary : colors.text },
                ]}
              >
                {day}
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  type.caption,
                  styles.hijri,
                  { color: isSelected ? colors.onPrimary : colors.textSecondary },
                ]}
              >
                {hijri.day}
              </Text>
              {/* A dot as well as the tint: colour is never the only signal. */}
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: hasEvent
                      ? isSelected
                        ? colors.onPrimary
                        : colors.primary
                      : 'transparent',
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  weekdays: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamily.semibold,
    paddingBottom: space.xs,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // Seven to a row, and tall enough for two numbers and a dot inside a 44pt target.
  cell: { width: `${100 / 7}%`, height: 52, alignItems: 'center', justifyContent: 'center' },
  day: { borderRadius: radius.card, borderWidth: 1.5 },
  gregorian: { fontFamily: fontFamily.semibold, lineHeight: lineFor(13) },
  // `includeFontPadding: false` removes Android's extra ascent/descent box, which is what
  // made two digits at 12pt need more room than the cell had.
  hijri: { lineHeight: lineFor(10), includeFontPadding: false },
  dot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 2 },
});
