import { useMemo, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Crypto from 'expo-crypto';

import { useTranslation } from '@/i18n';
import { BackLink } from '@/components/back-link';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { type IconName } from '@/components/icon';
import { MonthGrid } from '@/components/month-grid';
import { PendingChip } from '@/components/pending-chip';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useHijriOffset, usePublishEvent, type EventCategory } from '@/api/calendar';
import { useMyProfile } from '@/api/profile';
import { useSession } from '@/store/session';
import { formatHijri, toHijri } from '@/lib/hijri';
import { fontFamily, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * Adding to the village calendar (spec 05.4).
 *
 * **The date is picked on the calendar itself.** A date picker would mean
 * `@react-native-community/datetimepicker`, which is native code and therefore a new
 * build — the same reason the notice composer offers four expiry choices instead. But
 * there is a better answer here than there: the month grid already exists, the author has
 * just been looking at it, and it is the only control in the app that shows the Hijri
 * date beside the Gregorian one. Someone entering Muharram is thinking in Hijri, and a
 * stock picker cannot show them that column at all.
 *
 * **Length is chips, not a second date.** Asking for an end date means explaining whether
 * it is inclusive. "Three days" is what people say, and the screen turns it into the end
 * date the table wants.
 *
 * Everything that decides trust is server-side: `publish_event` stamps `created_by` and
 * refuses any unit the author does not administer, so this screen cannot grant itself
 * anything by being wrong.
 */

/**
 * Each category is a glyph as well as a word (spec 08.6): a chip reading "Local
 * festival" is no use to someone who does not read, and these five have to be told
 * apart at a glance.
 */
const CATEGORIES: { key: EventCategory; icon: IconName }[] = [
  { key: 'religious_islamic', icon: 'moon' },
  { key: 'religious_buddhist', icon: 'mountain' },
  { key: 'cultural_local', icon: 'spark' },
  { key: 'national', icon: 'flag' },
  { key: 'civic_local', icon: 'people' },
];

/** What people actually say when asked how long something lasts. */
const LENGTHS = [1, 2, 3, 7] as const;

function iso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

export default function NewEventScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();

  const { session } = useSession();
  const profile = useMyProfile(session?.user.id);
  const villageId = profile.data?.village_id ?? null;

  const offset = useHijriOffset(villageId);
  const publish = usePublishEvent();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<EventCategory>('cultural_local');
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [starts, setStarts] = useState(() => new Date());
  const [length, setLength] = useState<number>(1);
  const [followsHijri, setFollowsHijri] = useState(false);
  const [note, setNote] = useState<{ key: string; bad: boolean } | null>(null);

  // A new id per draft, so a queued event that retries cannot publish twice.
  const draftId = useMemo(() => Crypto.randomUUID(), []);
  const offsetDays = offset.data ?? 0;

  const ends = useMemo(() => {
    if (length <= 1) return null;
    const end = new Date(starts);
    end.setDate(end.getDate() + length - 1);
    return end;
  }, [starts, length]);

  async function add() {
    setNote(null);
    if (!title.trim()) {
      setNote({ key: 'calendar.needTitle', bad: true });
      return;
    }
    if (!villageId) return;

    const result = await publish.mutateAsync({
      geoUnitId: villageId,
      title: title.trim(),
      description: description.trim() || null,
      category,
      startsOn: iso(starts),
      endsOn: ends ? iso(ends) : null,
      followsHijri,
      draftId,
    });

    if (result.ok) {
      router.back();
      return;
    }
    // Queued is not a failure: it is written down and will send.
    setNote(
      'queued' in result
        ? { key: 'errors.queued', bad: false }
        : { key: `errors.${result.code}`, bad: true },
    );
  }

  return (
    <Screen
      footer={
        // The message belongs beside the button, not at the top of the form. Found on the
        // device: pressing "Add it" with no title put "Say what it is." three screens up,
        // so the button read as dead. A form error has to appear where the eye already is.
        <View style={styles.footer}>
          {note ? <Banner message={t(note.key)} tone={note.bad ? 'danger' : 'info'} /> : null}
          <Button
            label={t('calendar.publish')}
            onPress={() => void add()}
            loading={publish.isPending}
          />
        </View>
      }
    >
      <BackLink />
      <Text style={[type.display, { color: colors.text }]}>{t('calendar.newTitle')}</Text>

      <PendingChip />

      <TextField
        label={t('calendar.what')}
        hint={t('calendar.whatHint')}
        value={title}
        onChangeText={setTitle}
        maxLength={80}
        autoCapitalize="sentences"
      />

      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('calendar.whichDay')}
      </Text>

      {/* The grid, not a picker: it is already built, the author has just been reading
          it, and it is the only control here that shows the Hijri date beside the
          Gregorian one. */}
      <Card>
        <Text style={[type.caption, styles.chosen, { color: colors.textSecondary }]}>
          {starts.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })} ·{' '}
          {formatHijri(toHijri(starts, offsetDays))}
        </Text>
        <MonthGrid
          month={month}
          selected={starts}
          marked={new Set()}
          offsetDays={offsetDays}
          onSelect={(date) => {
            setStarts(date);
            setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
          }}
        />
      </Card>

      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('calendar.howLong')}
      </Text>
      <View style={styles.chips}>
        {LENGTHS.map((days) => (
          <Chip
            key={days}
            label={t('calendar.days', { count: days })}
            selected={length === days}
            onPress={() => setLength(days)}
          />
        ))}
      </View>

      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('calendar.whatKind')}
      </Text>
      <View style={styles.chips}>
        {CATEGORIES.map(({ key, icon }) => (
          <Chip
            key={key}
            icon={icon}
            label={t(`calendar.category.${key}`)}
            selected={category === key}
            onPress={() => setCategory(key)}
          />
        ))}
      </View>

      <TextField
        label={t('calendar.moreDetail')}
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={400}
        autoCapitalize="sentences"
      />

      {/* Recorded so that next year's eleven-day move reads as the calendar working
          rather than as somebody mistyping the date. */}
      <Card>
        <View style={styles.switchRow}>
          <View style={styles.grow}>
            <Text style={[type.bodySmall, styles.bold, { color: colors.text }]}>
              {t('calendar.hijriSwitch')}
            </Text>
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {t('calendar.hijriSwitchHint')}
            </Text>
          </View>
          <Switch
            value={followsHijri}
            onValueChange={setFollowsHijri}
            accessibilityLabel={t('calendar.hijriSwitch')}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: fontFamily.semibold, fontWeight: '600', paddingTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  chosen: { textAlign: 'center', paddingBottom: space.xs },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grow: { flex: 1 },
  bold: { fontFamily: fontFamily.semibold, fontWeight: '600' },
  footer: { gap: space.sm },
});
