import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import i18n, { useTranslation } from '@/i18n';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { MonthGrid } from '@/components/month-grid';
import { Screen } from '@/components/screen';
import { StatusPill } from '@/components/status-pill';
import {
  daysWithEvents,
  eventsOn,
  useHijriOffset,
  useMonthEvents,
  useWithdrawEvent,
} from '@/api/calendar';
import { useMyAdminUnits, useMyProfile } from '@/api/profile';
import { useSession } from '@/store/session';
import { iconForCategory } from '@/lib/event-category';
import { formatHijri, toHijri } from '@/lib/hijri';
import { fontFamily, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * The dual calendar (spec 05.1).
 *
 * A month at a time, with the day's events beneath it. The Hijri date is shown for the
 * selected day in full — `12 Rajab 1448` — and as a bare number in every cell, because
 * the number is what people scan for and the month name is what they need once.
 *
 * **Every Hijri date here is corrected before it is drawn.** `my_hijri_offset()` carries
 * the district's −2…+2 day correction, set after the moon is sighted, and spec 05.2 is
 * clear that without it the app prints a date nobody in the valley keeps. The correction
 * is stated on the screen rather than applied invisibly: a reader who disagrees with the
 * date should be able to see that an offset is in force and that it has an author.
 *
 * There is no composer yet, so this screen reads and does not write. It renders empty
 * rather than inventing anything (spec 01.8 #4).
 */
export default function CalendarScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();

  const { session } = useSession();
  const profile = useMyProfile(session?.user.id);
  const villageId = profile.data?.village_id ?? null;

  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => new Date());

  const adminUnits = useMyAdminUnits(session?.user.id);
  const withdraw = useWithdrawEvent();

  const canManage = (adminUnits.data ?? []).length > 0;

  const offset = useHijriOffset(villageId);
  const events = useMonthEvents(villageId, month);

  const offsetDays = offset.data ?? 0;
  const all = useMemo(() => events.data ?? [], [events.data]);
  const marked = useMemo(() => daysWithEvents(all, month), [all, month]);
  const onSelectedDay = useMemo(() => eventsOn(all, selected), [all, selected]);

  const shift = (by: number) =>
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + by, 1));

  const monthLabel = month.toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' });
  const selectedHijri = formatHijri(toHijri(selected, offsetDays), t);

  return (
    <Screen
      footer={
        // Only for someone who administers somewhere. A row that leads to a refusal is
        // worse than no row (spec 01.8 #4), and `admins_geo` would refuse anyway.
        canManage ? (
          <Button
            label={t('calendar.add')}
            onPress={() => router.push('/calendar/new')}
            accessibilityHint={t('calendar.addHint')}
          />
        ) : undefined
      }
    >
      <Text style={[type.display, { color: colors.text }]}>{t('calendar.title')}</Text>

      <Card>
        <View style={styles.monthBar}>
          <Pressable
            onPress={() => shift(-1)}
            accessibilityRole="button"
            accessibilityLabel={monthLabel}
            style={({ pressed }) => [styles.arrow, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Icon name="back" size={20} color={colors.primary} />
          </Pressable>

          <View style={styles.monthText}>
            <Text style={[type.h2, styles.bold, { color: colors.text }]}>{monthLabel}</Text>
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {formatHijri(toHijri(new Date(month.getFullYear(), month.getMonth(), 15), offsetDays), t)}
            </Text>
          </View>

          <Pressable
            onPress={() => shift(1)}
            accessibilityRole="button"
            accessibilityLabel={monthLabel}
            style={({ pressed }) => [styles.arrow, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Icon name="arrow" size={20} color={colors.primary} />
          </Pressable>
        </View>

        <MonthGrid
          month={month}
          selected={selected}
          marked={marked}
          offsetDays={offsetDays}
          onSelect={setSelected}
        />

        {/* Said out loud rather than applied silently. A date a reader disagrees with
            should show that a correction is in force, and that someone set it. */}
        {offsetDays !== 0 ? (
          <Text style={[type.caption, styles.offset, { color: colors.textSecondary }]}>
            {t('calendar.offsetNote', { days: Math.abs(offsetDays) })}
          </Text>
        ) : null}

        {canManage ? (
          <Button
            label={t('calendar.offsetTitle')}
            variant="ghost"
            onPress={() => router.push('/calendar/offset')}
          />
        ) : null}
      </Card>

      <Text style={[type.bodySmall, styles.dayHeading, { color: colors.text }]}>
        {selected.toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' })} · {selectedHijri}
      </Text>

      {onSelectedDay.length === 0 ? (
        <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
          {t(marked.size === 0 ? 'calendar.nothingMonth' : 'calendar.nothingToday')}
        </Text>
      ) : (
        onSelectedDay.map((event) => (
          <Card key={event.id}>
            <View style={styles.eventTop}>
              <Text style={[type.body, styles.bold, styles.grow, { color: colors.text }]}>
                {event.title}
              </Text>
              <StatusPill
                label={t(`calendar.category.${event.category}`)}
                tone="neutral"
                icon={iconForCategory(event.category)}
              />
            </View>

            {event.ends_on && event.ends_on !== event.starts_on ? (
              <Text style={[type.caption, { color: colors.textSecondary }]}>
                {t('calendar.multiDay', {
                  from: formatHijri(toHijri(new Date(`${event.starts_on}T00:00:00`), offsetDays), t),
                  to: formatHijri(toHijri(new Date(`${event.ends_on}T00:00:00`), offsetDays), t),
                })}
              </Text>
            ) : null}

            {event.description ? (
              <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
                {event.description}
              </Text>
            ) : null}

            {/* Why this date will not be the same next year. Without it, an eleven-day
                move looks like somebody mistyped it. */}
            {event.follows_hijri ? (
              <Text style={[type.caption, { color: colors.textSecondary }]}>
                {t('calendar.followsHijri')}
              </Text>
            ) : null}

            {/* An admin who can put something on the calendar has to be able to take it
                off again. Without this, a wrong date is on every phone in the village
                until someone with database access is asked — and `withdraw_event` has
                existed on the server the whole time with nothing calling it.

                Behind the system dialog deliberately: this is the app's first modal
                confirm, and a destructive action on everyone else's screen deserves the
                affordance people already know rather than a styled one they have to
                learn. The labels are ours and translated; only the frame is Android's. */}
            {canManage ? (
              <Button
                label={t('calendar.remove')}
                variant="ghost"
                loading={withdraw.isPending}
                onPress={() =>
                  Alert.alert(t('calendar.removeAsk', { title: event.title }), t('calendar.removeBody'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    {
                      text: t('calendar.remove'),
                      style: 'destructive',
                      onPress: () => withdraw.mutate(event.id),
                    },
                  ])
                }
              />
            ) : null}
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthBar: { flexDirection: 'row', alignItems: 'center', paddingBottom: space.sm },
  monthText: { flex: 1, alignItems: 'center' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  bold: { fontFamily: fontFamily.semibold, fontWeight: '600' },
  grow: { flex: 1 },
  offset: { paddingTop: space.sm, textAlign: 'center' },
  dayHeading: { fontFamily: fontFamily.semibold, fontWeight: '600', paddingTop: space.sm },
  eventTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
