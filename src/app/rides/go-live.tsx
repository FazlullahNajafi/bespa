import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useTranslation } from '@/i18n';
import { BackLink } from '@/components/back-link';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { StatusPill } from '@/components/status-pill';
import { TextField } from '@/components/text-field';
import {
  useEndLive,
  useGoLive,
  useClearLiveLocation,
  useLiveBoard,
  useMyLiveDefaults,
  useSetLiveLocation,
  useMyVehicles,
  useSetLiveSeats,
} from '@/api/rides';
import { useAmVerifiedDriver } from '@/api/driver';
import { useMyPrivate, useMyProfile } from '@/api/profile';
import { useGeoUnit } from '@/api/geo';
import { useSession } from '@/store/session';
import { getFix } from '@/lib/location';
import { COUNTRY_CODE, fromE164, isValidNational, toE164 } from '@/lib/phone';
import { fontFamily, radius, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * "Go live" — spec 04.4's three taps.
 *
 * Pick route, set seats with a big stepper, go. Nothing else: this is the screen a
 * driver uses while sitting at the stand with the engine running, and every extra field
 * is a reason not to bother.
 *
 * **The stepper is buttons, not a keyboard.** Seats free is a number between zero and
 * about six, it changes several times while waiting, and opening a keyboard to change a
 * 4 to a 3 is the difference between a board that stays current and one that does not.
 * The −/+ controls are 56pt.
 *
 * **While live, the same screen becomes the controls.** Spec 04.4 wants a persistent
 * notification with −1 seat and Departed; a notification action needs native work this
 * build does not have, so the screen itself carries those two controls and says the van
 * drops off by itself in 45 minutes. The auto-expiry is what makes the missing
 * notification survivable — a driver who forgets is corrected by the clock.
 */

const DESTINATIONS = ['Kargil', 'Baroo', 'Minjee', 'Trespone', 'Choskore', 'Drass'];

export default function GoLiveScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();

  const { session } = useSession();
  const me = session?.user.id ?? null;
  const profile = useMyProfile(session?.user.id);
  const priv = useMyPrivate(session?.user.id);
  const village = useGeoUnit(profile.data?.village_id);

  const vehicles = useMyVehicles(session?.user.id);
  const verified = useAmVerifiedDriver(Boolean(session));
  const board = useLiveBoard(true);
  const goLive = useGoLive();
  const setSeats = useSetLiveSeats();
  const endLive = useEndLive();
  const usual = useMyLiveDefaults(Boolean(session));
  const setLocation = useSetLiveLocation();
  const clearLocation = useClearLiveLocation();

  // Sharing is off until the driver turns it on, and it is not remembered between
  // rides. A setting that persists would mean a driver who agreed once keeps
  // broadcasting on every trip afterwards, which is not what they agreed to.
  const [sharing, setSharing] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  const vehicle = vehicles.data?.[0] ?? null;
  const mine = useMemo(
    () => (board.data ?? []).find((ride) => ride.driver_id === me) ?? null,
    [board.data, me],
  );

  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [seats, setSeatsCount] = useState(4);
  const [fare, setFare] = useState('');
  const [stand, setStand] = useState('');
  const [phone, setPhone] = useState<string | undefined>();
  const [note, setNote] = useState<{ key: string; bad: boolean } | null>(null);

  // While the toggle is on and this screen is open, post a fix every half minute.
  //
  // Foreground only, and that is the whole design: a background-location grant would
  // make this a tracking app, and the permission prompt says so in words that would
  // stop a driver installing it. A driver going live already has the phone in their
  // hand; the ride expires in 45 minutes regardless.
  const liveId = mine?.id ?? null;
  // Held in a ref and refreshed in an effect, not during render: the interval below
  // must not be torn down and rebuilt every time the mutation object changes
  // identity, which would restart the thirty seconds on every render.
  const postFix = useRef(setLocation);
  useEffect(() => {
    postFix.current = setLocation;
  });

  useEffect(() => {
    if (!sharing || !liveId) return;
    let stopped = false;

    async function send() {
      const fix = await getFix();
      if (stopped) return;
      if (fix.status !== 'ok') {
        // Turning the toggle back off is the honest answer: leaving it on with no
        // position says the van is being tracked when it is not.
        setSharing(false);
        setLocationNote(fix.status === 'denied' ? 'rides.board.locationDenied' : 'rides.board.locationFailed');
        return;
      }
      await postFix.current.mutateAsync({
        liveId: liveId as string,
        lat: fix.fix.lat,
        lng: fix.fix.lon,
      });
    }

    void send();
    const timer = setInterval(() => void send(), 30_000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [sharing, liveId]);

  const places = useMemo(() => {
    const name = village.data?.name_en?.trim();
    if (!name || DESTINATIONS.includes(name)) return DESTINATIONS;
    return [name, ...DESTINATIONS];
  }, [village.data?.name_en]);

  const fromValue = from ?? village.data?.name_en ?? '';
  const phoneValue = phone ?? fromE164(priv.data?.phone ?? null);
  const phoneValid = phoneValue.trim().length === 0 || isValidNational(phoneValue.trim());

  const cap = vehicle?.seats ?? 6;

  async function start() {
    setNote(null);
    if (!vehicle) {
      setNote({ key: 'rides.needVehicle', bad: true });
      return;
    }
    if (!fromValue || !to) {
      setNote({ key: 'rides.needRoute', bad: true });
      return;
    }
    if (fromValue.toLowerCase() === to.toLowerCase()) {
      setNote({ key: 'rides.needDifferent', bad: true });
      return;
    }

    const result = await goLive.mutateAsync({
      vehicleId: vehicle.id,
      fromLabel: fromValue,
      toLabel: to,
      seatsFree: seats,
      fare: fare.trim() ? Number(fare) : null,
      standNote: stand.trim() || null,
      contactPhone: phoneValue.trim() ? toE164(phoneValue.trim()) : null,
    });

    setNote(
      result.ok
        ? { key: 'rides.live', bad: false }
        : { key: `errors.${result.code}`, bad: true },
    );
  }

  if (!verified.isPending && verified.data === false) {
    return (
      <Screen>
        <BackLink />
        <Text style={[type.display, { color: colors.text }]}>{t('rides.board.goLive')}</Text>
        <Card>
          <Text style={[type.body, { color: colors.text }]}>
            {t('driver.notVerifiedYet')}
          </Text>
        </Card>
        <Button label={t('driver.verifyCta')} onPress={() => router.push('/driver')} />
      </Screen>
    );
  }

  if (!vehicles.isPending && !vehicle) {
    return (
      <Screen>
        <BackLink />
        <Text style={[type.display, { color: colors.text }]}>{t('rides.board.goLive')}</Text>
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('rides.needVehicle')}</Text>
        </Card>
        <Button label={t('rides.addVehicle')} onPress={() => router.push('/rides/vehicle')} />
      </Screen>
    );
  }

  // ---- already live: the screen becomes the controls ------------------------
  if (mine) {
    const full = mine.seats_free === 0;

    // Which of the two steppers is spinning. The mutation already carries the number it
    // was given, so telling "one less" from "one more" needs no extra state.
    const changingTo = setSeats.isPending ? (setSeats.variables?.seatsFree ?? null) : null;

    return (
      <Screen>
        <BackLink />
        <Text style={[type.display, { color: colors.text }]}>{t('rides.board.live')}</Text>

        {/* The same pill the passengers' board shows, in the same words. A driver
            looking at "0 seats left" has to work out what everyone else is being told;
            "Full" is what they are being told. */}
        <Card>
          <View style={styles.liveTop}>
            <Text style={[type.body, styles.bold, styles.grow, { color: colors.text }]}>
              {mine.from_label} → {mine.to_label}
            </Text>
            <StatusPill
              label={
                full
                  ? t('rides.board.full')
                  : t('rides.board.seatsLeft', { count: mine.seats_free })
              }
              tone={full ? 'warning' : 'success'}
            />
          </View>
          {mine.claimed > 0 ? (
            <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
              {t('rides.board.claimed', { count: mine.claimed })}
            </Text>
          ) : null}
        </Card>

        <Banner
          message={full ? t('rides.board.fullNote') : t('rides.board.goLiveIntro')}
          tone="info"
        />

        {/* Both directions. A count that only goes down leaves a driver whose passenger
            walked off showing "Full" until the 45 minutes run out, and the one tap too
            many is the easiest mistake to make on a stepper.

            Two words each, not "One more seat": side by side, the longer label wraps in
            one button and not the other, and the pair ends up visibly uneven. What they
            change is written directly above them. */}
        <View style={styles.seatRow}>
          <View style={styles.grow}>
            <Button
              label={t('rides.board.minusOne')}
              variant="secondary"
              disabled={full || setSeats.isPending}
              loading={changingTo !== null && changingTo < mine.seats_free}
              onPress={() =>
                void setSeats.mutateAsync({
                  liveId: mine.id,
                  seatsFree: Math.max(0, mine.seats_free - 1),
                })
              }
            />
          </View>
          <View style={styles.grow}>
            <Button
              label={t('rides.board.plusOne')}
              variant="secondary"
              disabled={mine.seats_free >= cap || setSeats.isPending}
              loading={changingTo !== null && changingTo > mine.seats_free}
              onPress={() =>
                void setSeats.mutateAsync({
                  liveId: mine.id,
                  seatsFree: Math.min(cap, mine.seats_free + 1),
                })
              }
            />
          </View>
        </View>

        {/* Where I am — off by default, and off again when the screen closes.

            A driver broadcasting their position is the most intrusive thing this app
            does, so it is a deliberate act per ride rather than a setting: nothing
            remembers it, and ending the ride ends it. The line underneath says what
            the board will show, because "share my location" on its own does not tell
            a driver who can see it. */}
        <View style={styles.shareRow}>
          <View style={styles.grow}>
            <Button
              label={sharing ? t('rides.board.sharingOn') : t('rides.board.shareWhereIAm')}
              variant={sharing ? 'primary' : 'secondary'}
              leading={
                <Icon
                  name="locate"
                  size={20}
                  color={sharing ? colors.onPrimary : colors.primary}
                />
              }
              onPress={() => {
                setLocationNote(null);
                if (sharing) {
                  setSharing(false);
                  void clearLocation.mutateAsync(mine.id);
                } else {
                  setSharing(true);
                }
              }}
            />
          </View>
        </View>
        <Text style={[type.caption, styles.shareNote, { color: colors.textSecondary }]}>
          {t(locationNote ?? (sharing ? 'rides.board.sharingNote' : 'rides.board.shareNote'))}
        </Text>

        {/* Departed is destructive — it takes the van off the board and going live again
            is a new row — and it sits under a control meant to be tapped repeatedly.
            The banner above changes height as the van fills and empties, so everything
            below it moves between taps; without this gap a thumb aimed at the seat
            buttons can land on Departed. Found exactly that way on the device. */}
        <View style={styles.departGap} />

        <Button
          label={t('rides.board.departed')}
          variant="danger"
          leading={<Icon name="arrow" size={20} color={colors.onDanger} />}
          loading={endLive.isPending}
          onPress={async () => {
            const result = await endLive.mutateAsync({
              liveId: mine.id,
              reason: 'departed',
            });
            if (result.ok) router.back();
          }}
        />
      </Screen>
    );
  }

  // ---- not live yet ---------------------------------------------------------
  return (
    <Screen
      footer={
        <Button
          label={t('rides.board.goLive')}
          onPress={() => void start()}
          loading={goLive.isPending}
          disabled={!phoneValid}
        />
      }
    >
      <BackLink />

      <Text style={[type.display, { color: colors.text }]}>
        {t('rides.board.goLiveTitle')}
      </Text>
      <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
        {t('rides.board.goLiveIntro')}
      </Text>

      {note ? (
        <Banner message={t(note.key)} tone={note.bad ? 'danger' : 'info'} />
      ) : null}

      {vehicle ? (
        <Card>
          <View style={styles.vehicleRow}>
            <Icon name="car" size={18} color={colors.textSecondary} />
            <Text style={[type.bodySmall, styles.grow, { color: colors.text }]}>
              {t(`rides.vehicle.${vehicle.type}`)}
              {vehicle.registration ? ` · ${vehicle.registration}` : ''}
            </Text>
            <Button
              label={t('common.edit')}
              variant="ghost"
              onPress={() => router.push('/rides/vehicle')}
            />
          </View>
        </Card>
      ) : null}

      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('rides.fromWhere')}
      </Text>
      <View style={styles.chips}>
        {places.map((name) => (
          <Chip
            key={`f-${name}`}
            label={name}
            selected={fromValue === name}
            onPress={() => setFrom(name)}
          />
        ))}
      </View>

      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('rides.toWhere')}
      </Text>
      <View style={styles.chips}>
        {places.map((name) => (
          <Chip
            key={`t-${name}`}
            label={name}
            selected={to === name}
            onPress={() => setTo(name)}
          />
        ))}
      </View>

      {/* The stepper. Buttons rather than a keyboard, because this number changes while
          the driver is sitting in the van watching people arrive. */}
      <Text style={[type.bodySmall, styles.heading, { color: colors.text }]}>
        {t('rides.board.seatsNow')}
      </Text>
      <View style={styles.stepper}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('rides.board.minusSeat')}
          onPress={() => setSeatsCount((n) => Math.max(0, n - 1))}
          style={[styles.step, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Text style={[type.display, { color: colors.primary }]}>−</Text>
        </Pressable>

        <Text style={[type.display, styles.count, { color: colors.text }]}>{seats}</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="+1"
          onPress={() => setSeatsCount((n) => Math.min(cap, n + 1))}
          style={[styles.step, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Text style={[type.display, { color: colors.primary }]}>+</Text>
        </Pressable>
      </View>

      {/* What this driver has charged before, as taps.

          The field stays underneath: a one-off fare still has to be typeable, and a
          driver on their first ride has no history, so chips alone would be a dead
          row. Nothing here is a suggestion — every number is one they set themselves,
          because a price the app invented is both fake data (spec 01.8 #4) and an
          argument at the stand. */}
      {usual.data?.fares.length ? (
        <View style={styles.usual}>
          {usual.data.fares.map((amount) => (
            <Chip
              key={amount}
              label={`₹${amount}`}
              selected={fare === String(amount)}
              onPress={() => setFare(fare === String(amount) ? '' : String(amount))}
            />
          ))}
        </View>
      ) : null}
      <TextField
        label={t('rides.board.fare')}
        value={fare}
        onChangeText={setFare}
        keyboardType="numeric"
        maxLength={5}
      />

      {usual.data?.stands.length ? (
        <View style={styles.usual}>
          {usual.data.stands.map((place) => (
            <Chip
              key={place}
              label={place}
              selected={stand === place}
              onPress={() => setStand(stand === place ? '' : place)}
            />
          ))}
        </View>
      ) : null}
      <TextField
        label={t('rides.board.stand')}
        hint={t('rides.board.standHint')}
        value={stand}
        onChangeText={setStand}
        maxLength={80}
        autoCapitalize="sentences"
      />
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  shareRow: { flexDirection: 'row', paddingTop: space.md },
  shareNote: { paddingTop: space.xs },
  usual: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingTop: space.sm },
  heading: { fontFamily: fontFamily.semibold, fontWeight: '600', paddingTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  vehicleRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  grow: { flex: 1 },
  bold: { fontFamily: fontFamily.semibold, fontWeight: '600' },
  liveTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  seatRow: { flexDirection: 'row', gap: space.sm },
  departGap: { height: space.lg },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  step: {
    width: 64,
    height: 64,
    borderRadius: radius.card,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { minWidth: 48, textAlign: 'center' },
});
