import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { BackLink } from '@/components/back-link';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useHijriOffset, useOffsetHistory, useSetHijriOffset } from '@/api/calendar';
import { useMyAdminUnits, useMyProfile } from '@/api/profile';
import { useSession } from '@/store/session';
import { formatHijri, toHijri } from '@/lib/hijri';
import { relativeDate } from '@/lib/relative-date';
import { fontFamily, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * The Hijri correction (spec 05.2).
 *
 * The screen the whole calendar rests on. An algorithmic Hijri date is arithmetic; the
 * date Kargil keeps is a sighting, and the two differ by a day or two. Without this the
 * app prints a Ramadan nobody is fasting in.
 *
 * **It shows what today would become before it is set.** A correction is applied to every
 * date in the app at once, so the one thing an admin needs is to see the consequence
 * while choosing rather than after — the example line is the whole interface, and the
 * chips are just how you move it.
 *
 * **Every change is kept and shown to everyone.** `hijri_offset_log` is append-only and
 * `hijri_offset_history` is readable by anyone signed in, not only by admins. A religious
 * date the app has shifted must be answerable with a name and a reason; an audit trail
 * only its author can read is not one.
 *
 * Per district, never per village: the moon is sighted for a district, and letting two
 * villages twelve miles apart disagree about Eid would be the app inventing a dispute.
 */

/** −2…+2, which is the whole range a sighting ever disagrees by. */
const CHOICES = [-2, -1, 0, 1, 2] as const;

export default function HijriOffsetScreen() {
  const { t } = useTranslation();
  const colors = useColors();

  const { session } = useSession();
  const profile = useMyProfile(session?.user.id);
  const villageId = profile.data?.village_id ?? null;

  const adminUnits = useMyAdminUnits(session?.user.id);
  const current = useHijriOffset(villageId);
  const save = useSetHijriOffset();

  /**
   * The unit the correction is written against.
   *
   * A district where the person administers one, because that is the scope a moon is
   * sighted for; otherwise whatever they do administer, so a village admin is not simply
   * refused. `admins_geo` decides for real, server-side — this only picks what to show.
   */
  const unit =
    (adminUnits.data ?? []).find((u) => u.type === 'district') ??
    (adminUnits.data ?? [])[0] ??
    null;
  const unitId = unit?.id ?? null;
  const history = useOffsetHistory(unitId);

  const [days, setDays] = useState<number | null>(null);
  const [why, setWhy] = useState('');
  const [note, setNote] = useState<{ key: string; bad: boolean } | null>(null);

  const inForce = current.data ?? 0;
  const chosen = days ?? inForce;

  async function apply() {
    if (!unitId) return;
    setNote(null);

    const result = await save.mutateAsync({ unitId, days: chosen, note: why });
    setNote(
      result.ok
        ? { key: 'calendar.offsetSaved', bad: false }
        : { key: `errors.${'code' in result ? result.code : 'unknown'}`, bad: true },
    );
    if (result.ok) setWhy('');
  }

  if (!adminUnits.isPending && !unitId) {
    return (
      <Screen>
        <BackLink />
        <Text style={[type.display, { color: colors.text }]}>{t('calendar.offsetTitle')}</Text>
        <Banner message={t('errors.not_permitted')} tone="info" />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        // Beside the button, for the same reason as the composer: an answer that appears
        // above the fold is an answer nobody sees.
        <View style={styles.footer}>
          {note ? <Banner message={t(note.key)} tone={note.bad ? 'danger' : 'info'} /> : null}
          <Button
            label={t('calendar.offsetSave')}
            onPress={() => void apply()}
            loading={save.isPending}
            disabled={chosen === inForce && !why.trim()}
          />
        </View>
      }
    >
      <BackLink />
      <Text style={[type.display, { color: colors.text }]}>{t('calendar.offsetTitle')}</Text>
      <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
        {t('calendar.offsetIntro')}
      </Text>

      <Card>
        <Text style={[type.caption, { color: colors.textSecondary }]}>
          {t('calendar.offsetFor', { place: unit?.name_en ?? '' })}
        </Text>

        <View style={styles.chips}>
          {CHOICES.map((value) => (
            <Chip
              key={value}
              label={value === 0 ? t('calendar.offsetNone') : value > 0 ? `+${value}` : `${value}`}
              selected={chosen === value}
              onPress={() => setDays(value)}
            />
          ))}
        </View>

        {/* The consequence, before it is committed. Choosing a number in the abstract is
            not the task; seeing which day today becomes is. */}
        <Text style={[type.body, styles.example, { color: colors.text }]}>
          {t('calendar.offsetExample', {
            date: formatHijri(toHijri(new Date(), chosen), t),
          })}
        </Text>
      </Card>

      <TextField
        label={t('calendar.offsetWhy')}
        value={why}
        onChangeText={setWhy}
        maxLength={160}
        autoCapitalize="sentences"
      />

      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('calendar.offsetHistory')}
      </Text>

      {(history.data ?? []).length === 0 ? (
        <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
          {t('calendar.offsetNobody')}
        </Text>
      ) : (
        (history.data ?? []).map((entry) => {
          const when = relativeDate(entry.set_at);
          return (
          <Card key={`${entry.set_at}-${entry.offset_days}`}>
            <Text style={[type.bodySmall, styles.bold, { color: colors.text }]}>
              {entry.offset_days === 0
                ? t('calendar.offsetNone')
                : entry.offset_days > 0
                  ? `+${entry.offset_days}`
                  : `${entry.offset_days}`}
            </Text>
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {t('calendar.offsetBy', {
                name: entry.set_by_name ?? '',
                when: t(when.key, when.values),
              })}
            </Text>
            {entry.note ? (
              <Text style={[type.caption, { color: colors.textSecondary }]}>{entry.note}</Text>
            ) : null}
          </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingVertical: space.sm },
  example: { textAlign: 'center', paddingTop: space.xs },
  heading: { fontFamily: fontFamily.semibold, fontWeight: '600', paddingTop: space.sm },
  bold: { fontFamily: fontFamily.semibold, fontWeight: '600' },
  footer: { gap: space.sm },
});
