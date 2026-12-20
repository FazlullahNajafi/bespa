import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useTranslation } from '@/i18n';
import { BackLink } from '@/components/back-link';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CountStepper } from '@/components/count-stepper';
import { Chip } from '@/components/chip';
import { DatePicker } from '@/components/date-picker';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useCreateTrip, useMyVehicles } from '@/api/rides';
import { useAmVerifiedDriver } from '@/api/driver';
import { useMyPrivate, useMyProfile } from '@/api/profile';
import { useGeoUnit } from '@/api/geo';
import { useSession } from '@/store/session';
import { COUNTRY_CODE, fromE164, isValidNational, toE164 } from '@/lib/phone';
import { fontFamily, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * Posting a trip (spec 04.3, target: under 45 seconds).
 *
 * Rewritten on 2026-11-06 after it was tried on a phone and was, fairly, called
 * complicated. It had fourteen fields including the whole vehicle setup, an ISO
 * `YYYY-MM-DD` text box, and a row of chips reading `11-06`, `11-07` — month-day, which
 * is not how anyone here writes a date and was ambiguous on its face.
 *
 * What changed, and why each one:
 *
 * - **The vehicle moved to its own screen** and is answered once. A driver posting their
 *   second trip of the week should not be asked again what they drive.
 * - **Where to is chips first.** Six destinations cover nearly every long-distance run
 *   out of Kargil; typing is there for the seventh, behind an "Other" chip.
 * - **The date is a calendar**, showing `06-11-2026`, with the month named above the
 *   grid. No ISO box, no numeric chips.
 * - **The time is five chips, not free text.** Spec 04.2 says departure times here are
 *   approximate by nature and the UI should not pretend otherwise, and these are the
 *   words drivers already use.
 * - **Pickup is optional and last**, where an optional field belongs.
 *
 * Six answers, four of them taps.
 */

/** Where long-distance runs out of Kargil actually go: spec 04.2's four corridors, plus
    the two local towns that are full journeys in their own right. */
const DESTINATIONS = ['Kargil', 'Leh', 'Srinagar', 'Zanskar', 'Jammu', 'Drass'];

/**
 * The driver's own village first, when it is not already one of the six.
 *
 * "Starting from" defaults to the village, which was in no chip — so the form opened
 * with nothing selected and read as unanswered, while actually being answered. Either
 * the default had to go or the chip had to exist; the default is right, so the chip
 * exists. Found on the device.
 */
function destinationsFor(village: string | null | undefined): string[] {
  const name = village?.trim();
  if (!name || DESTINATIONS.includes(name)) return DESTINATIONS;
  return [name, ...DESTINATIONS];
}

/** Spec 04.2's "departure window", as the phrases drivers use. */
const WINDOWS = ['earlyMorning', 'morning', 'afternoon', 'evening', 'night'] as const;

export default function NewTripScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();

  const { session } = useSession();
  const profile = useMyProfile(session?.user.id);
  const priv = useMyPrivate(session?.user.id);
  const village = useGeoUnit(profile.data?.village_id);

  const vehicles = useMyVehicles(session?.user.id);
  const verified = useAmVerifiedDriver(Boolean(session));
  const createTrip = useCreateTrip();

  const vehicle = vehicles.data?.[0] ?? null;

  const [from, setFrom] = useState<string | null>(null);
  const [fromOther, setFromOther] = useState('');
  const [to, setTo] = useState<string | null>(null);
  const [toOther, setToOther] = useState('');
  const [date, setDate] = useState('');
  const [when, setWhen] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  // A number from 1 to however many the van seats, so a stepper and not a keyboard.
  // Starts at 1: a driver who posts a trip is selling at least one seat, and a zero
  // would be a trip nobody can book.
  const [seats, setSeats] = useState(1);
  const [pickup, setPickup] = useState('');
  const [phone, setPhone] = useState<string | undefined>();
  const [note, setNote] = useState<{ key: string; bad: boolean } | null>(null);

  // Defaults to the driver's own village, which is where nearly every run starts.
  const fromValue =
    from === 'other' ? fromOther.trim() : (from ?? village.data?.name_en ?? '');
  const toValue = to === 'other' ? toOther.trim() : (to ?? '');

  const phoneValue = phone ?? fromE164(priv.data?.phone ?? null);
  const phoneValid = phoneValue.trim().length === 0 || isValidNational(phoneValue.trim());

  const places = destinationsFor(village.data?.name_en);

  async function publish() {
    setNote(null);

    if (!vehicle) {
      setNote({ key: 'rides.needVehicle', bad: true });
      return;
    }
    if (!fromValue || !toValue) {
      setNote({ key: 'rides.needRoute', bad: true });
      return;
    }
    if (fromValue.toLowerCase() === toValue.toLowerCase()) {
      setNote({ key: 'rides.needDifferent', bad: true });
      return;
    }
    if (!date) {
      setNote({ key: 'rides.needDate', bad: true });
      return;
    }
    const priceValue = Number(price);
    if (!price.trim() || Number.isNaN(priceValue) || priceValue < 0) {
      setNote({ key: 'rides.needPrice', bad: true });
      return;
    }
    // The stepper cannot produce anything outside 1..vehicle.seats, so these two are
    // now a backstop rather than the first line — kept because `create_trip` enforces
    // the same rule and a screen that silently disagreed with the server would be
    // worse than one that repeats it.
    const seatCount = seats;
    if (!Number.isInteger(seatCount) || seatCount < 1) {
      setNote({ key: 'rides.needSeats', bad: true });
      return;
    }
    if (seatCount > vehicle.seats) {
      setNote({ key: 'rides.tooManySeats', bad: true });
      return;
    }

    const result = await createTrip.mutateAsync({
      vehicleId: vehicle.id,
      fromLabel: fromValue,
      toLabel: toValue,
      date,
      pricePerSeat: priceValue,
      seatsTotal: seatCount,
      window: when ? t(`rides.window.${when}`) : null,
      pickupNote: pickup.trim() || null,
      contactPhone: phoneValue.trim() ? toE164(phoneValue.trim()) : null,
    });

    if (result.ok) {
      router.back();
      return;
    }
    setNote({ key: `errors.${result.code}`, bad: true });
  }

  // Spec 04.5 refuses an unverified driver server-side. Showing the offer instead of
  // the form means the refusal arrives before the typing rather than after it.
  if (!verified.isPending && verified.data === false) {
    return (
      <Screen>
        <BackLink />
        <Text style={[type.display, { color: colors.text }]}>{t('rides.postTrip')}</Text>
        <Card>
          <Text style={[type.body, { color: colors.text }]}>
            {t('driver.notVerifiedYet')}
          </Text>
        </Card>
        <Button label={t('driver.verifyCta')} onPress={() => router.push('/driver')} />
      </Screen>
    );
  }

  // Without a vehicle there is nothing to ask: the seat count comes from it, so the rest
  // of the form would be guesswork. One card, one button.
  if (!vehicles.isPending && !vehicle) {
    return (
      <Screen>
        <BackLink />
        <Text style={[type.display, { color: colors.text }]}>{t('rides.postTrip')}</Text>
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('rides.needVehicle')}</Text>
        </Card>
        <Button
          label={t('rides.addVehicle')}
          onPress={() => router.push('/rides/vehicle')}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <Button
          label={t('rides.publish')}
          onPress={() => void publish()}
          loading={createTrip.isPending}
          disabled={!phoneValid}
        />
      }
    >
      <BackLink />

      <Text style={[type.display, { color: colors.text }]}>{t('rides.postTrip')}</Text>
      <Banner message={t('rides.prototypeBody')} tone="danger" />

      {note ? (
        <Banner message={t(note.key)} tone={note.bad ? 'danger' : 'info'} />
      ) : null}

      {/* The vehicle, as a line rather than a form. Tap to change it. */}
      {vehicle ? (
        <Card>
          <View style={styles.vehicleRow}>
            <Icon name="car" size={18} color={colors.textSecondary} />
            <Text style={[type.bodySmall, styles.grow, { color: colors.text }]}>
              {t(`rides.vehicle.${vehicle.type}`)}
              {vehicle.registration ? ` · ${vehicle.registration}` : ''} ·{' '}
              {t('rides.vehicleSeatCount', { count: vehicle.seats })}
            </Text>
            <Button
              label={t('common.edit')}
              variant="ghost"
              onPress={() => router.push('/rides/vehicle')}
            />
          </View>
        </Card>
      ) : null}

      {/* 1 — from */}
      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('rides.fromWhere')}
      </Text>
      <View style={styles.chips}>
        {places.map((name) => (
          <Chip
            key={`f-${name}`}
            label={name}
            selected={from !== 'other' && fromValue === name}
            onPress={() => setFrom(name)}
          />
        ))}
        <Chip
          label={t('rides.otherPlace')}
          selected={from === 'other'}
          onPress={() => setFrom('other')}
        />
      </View>
      {from === 'other' ? (
        <TextField
          label={t('rides.from')}
          value={fromOther}
          onChangeText={setFromOther}
          autoCapitalize="words"
          autoCorrect={false}
        />
      ) : null}

      {/* 2 — to */}
      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('rides.toWhere')}
      </Text>
      <View style={styles.chips}>
        {places.map((name) => (
          <Chip
            key={`t-${name}`}
            label={name}
            selected={to !== 'other' && toValue === name}
            onPress={() => setTo(name)}
          />
        ))}
        <Chip
          label={t('rides.otherPlace')}
          selected={to === 'other'}
          onPress={() => setTo('other')}
        />
      </View>
      {to === 'other' ? (
        <TextField
          label={t('rides.to')}
          value={toOther}
          onChangeText={setToOther}
          autoCapitalize="words"
          autoCorrect={false}
        />
      ) : null}

      {/* 3 — the day */}
      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('rides.date')}
      </Text>
      <DatePicker value={date} onChange={setDate} label={t('rides.dateLabel')} />

      {/* 4 — roughly when */}
      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('rides.window.title')}
      </Text>
      <View style={styles.chips}>
        {WINDOWS.map((key) => (
          <Chip
            key={key}
            label={t(`rides.window.${key}`)}
            selected={when === key}
            onPress={() => setWhen(key)}
          />
        ))}
      </View>

      {/* 5 — money and seats, side by side because both are short numbers.
          Both labels are kept to one line: a two-line label on one side pushed its
          input a row lower than the other and the pair sat visibly crooked. */}
      <View style={styles.pair}>
        <View style={styles.half}>
          <TextField
            label={t('rides.price')}
            value={price}
            onChangeText={setPrice}
            keyboardType="numeric"
            maxLength={6}
          />
        </View>
      </View>

      <Text style={[type.bodySmall, styles.fieldLabel, { color: colors.textSecondary }]}>
        {t('rides.seatsOnSale')}
      </Text>
      <CountStepper
        value={seats}
        onChange={setSeats}
        min={1}
        max={vehicle?.seats ?? 1}
        decreaseLabel={t('rides.board.minusOne')}
        increaseLabel={t('rides.board.plusOne')}
      />

      {/* 6 — the number passengers call */}
      <TextField
        label={t('rides.phone')}
        hint={t('rides.phoneHint')}
        prefix={COUNTRY_CODE}
        value={phoneValue}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        maxLength={10}
        error={phoneValid ? undefined : t('profile.edit.phoneInvalid')}
      />

      {/* Not "where will you pick people up?".
          On a long run out of Kargil the driver collects from each passenger's own
          house — that is the norm here, and spec 04.2 says the same from the other
          side: pickup is the passenger's location, which the booking form already
          asks them for. Asking the driver was asking a question with no answer. What
          is left is an open note, which is where "I can collect from your house in
          town" actually belongs. */}
      <TextField
        label={t('rides.tripNote')}
        hint={t('rides.tripNoteHint')}
        value={pickup}
        onChangeText={setPickup}
        maxLength={160}
        autoCapitalize="sentences"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fieldLabel: { paddingTop: space.md },
  heading: { fontFamily: fontFamily.semibold, fontWeight: '600', paddingTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  vehicleRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  grow: { flex: 1 },
  pair: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1 },
});
