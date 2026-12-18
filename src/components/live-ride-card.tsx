import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';
import {
  HERE_METRES,
  formatDistance,
  mapsLink,
  metresBetween,
  type Point,
} from '@/lib/distance';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { StatusPill } from '@/components/status-pill';
import { liveSeatsLeft, type LiveRide } from '@/api/rides';
import { dial } from '@/lib/dial';
import { useNow } from '@/lib/use-now';
import { fontFamily, layout, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * One van on the short-distance board (spec 04.4).
 *
 * The card answers the only question this half of the module exists for — *what is
 * leaving soon and does it have room?* — in the order it is asked: where it is going,
 * how many seats are left, where it is waiting, and how long it has been there.
 *
 * **Call is the primary action, not "I'm coming".** The existing system is a phone call
 * to a driver you know, and spec 04.4 treats the claim as a courtesy signal layered on
 * top of that rather than a replacement for it. So Call is the filled button and "I'm
 * coming" sits beside it with copy saying plainly that it holds nothing.
 *
 * **Minutes live is shown**, because a van that went live four minutes ago and one that
 * has been waiting forty are different propositions, and the board would otherwise
 * flatten them.
 *
 * **A driver sees neither action on their own van.** Offering someone a seat in the
 * vehicle they are sitting in, and a button to telephone themselves, is the kind of
 * thing that makes a reader doubt everything else on the screen. Their own row is
 * marked as theirs instead.
 */
export function LiveRideCard({
  ride,
  me,
  onClaim,
  claiming,
  party,
  onParty,
  from,
}: {
  ride: LiveRide;
  /** The signed-in user, so a driver is not offered a seat in their own van. */
  me: string | null;
  onClaim: () => void;
  claiming: boolean;
  /** How many are walking over together. 1 unless they say otherwise. */
  party: number;
  onParty: (people: number) => void;
  /**
   * Where the reader is, if they have allowed it — so the card can say how far the
   * van is. Null is the ordinary case and the card simply says nothing: the distance
   * is a bonus, never the reason the card works.
   */
  from: Point | null;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const now = useNow(30_000);

  const mine = me !== null && ride.driver_id === me;

  // The van's position, and how far it is from the reader. Both or neither.
  const at: Point | null =
    ride.lat !== null && ride.lng !== null ? { lat: ride.lat, lon: ride.lng } : null;
  const away = (() => {
    if (!at || !from) return null;
    const metres = metresBetween(from, at);
    if (metres < HERE_METRES) return t('rides.board.here');
    const { value, unit } = formatDistance(metres);
    return t(unit === 'm' ? 'rides.board.awayM' : 'rides.board.awayKm', { value });
  })();
  const left = liveSeatsLeft(ride);
  const minutes = Math.max(0, Math.round((now - Date.parse(ride.went_live_at)) / 60000));

  return (
    <Card>
      <View style={styles.top}>
        <Text style={[type.body, styles.route, { color: colors.text }]}>
          {ride.from_label} → {ride.to_label}
        </Text>
        <StatusPill
          label={left > 0 ? t('rides.board.seatsLeft', { count: left }) : t('rides.board.full')}
          tone={left > 0 ? 'success' : 'warning'}
        />
      </View>

      <View style={styles.meta}>
        <Icon name="car" size={14} color={colors.textSecondary} />
        <Text style={[type.caption, { color: colors.textSecondary }]}>
          {t(`rides.vehicle.${ride.vehicle}`)}
          {ride.registration ? ` · ${ride.registration}` : ''}
        </Text>
      </View>

      <View style={styles.meta}>
        <Icon name="user" size={14} color={colors.textSecondary} />
        <Text style={[type.caption, { color: colors.textSecondary }]}>
          {ride.driver_name ?? ''} · {t('rides.driverUnverified')}
        </Text>
      </View>

      {ride.stand_note ? (
        <View style={styles.meta}>
          <Icon name="pin" size={14} color={colors.textSecondary} />
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            {ride.stand_note}
          </Text>
        </View>
      ) : null}

      <View style={styles.meta}>
        <Icon name="clock" size={14} color={colors.textSecondary} />
        <Text style={[type.caption, { color: colors.textSecondary }]}>
          {t('rides.board.liveFor', { minutes })}
          {ride.claimed > 0 ? ` · ${t('rides.board.claimed', { count: ride.claimed })}` : ''}
        </Text>
      </View>

      {ride.fare !== null ? (
        <Text style={[type.body, styles.fare, { color: colors.text }]}>
          ₹{Number(ride.fare).toFixed(0)}
        </Text>
      ) : null}

      {/* How far the van is, when both ends are known.

          The driver has to have turned sharing on AND the reader has to have allowed
          their own location — and either missing means no line at all, rather than a
          placeholder. A row saying "distance unavailable" is noise on a card someone
          reads at a stand in the cold. */}
      {away !== null ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t('rides.board.openInMaps')}
          onPress={() => void Linking.openURL(mapsLink(at as Point, `${ride.from_label} → ${ride.to_label}`))}
          style={styles.away}
        >
          <Icon name="pin" size={16} color={colors.primary} />
          <Text style={[type.caption, styles.awayText, { color: colors.primary }]}>
            {away}
          </Text>
        </Pressable>
      ) : null}

      {mine ? (
        <View style={styles.yours}>
          <Icon name="check" size={14} color={colors.primary} />
          <Text style={[type.caption, styles.yoursText, { color: colors.primary }]}>
            {t('rides.board.yours')}
          </Text>
        </View>
      ) : (
        <View style={styles.actions}>
          {ride.contact ? (
            <View style={styles.action}>
              <Button
                label={t('rides.callDriver')}
                leading={<Icon name="phone" size={20} color={colors.onPrimary} />}
                onPress={() => void dial(ride.contact as string)}
              />
            </View>
          ) : null}
          <View style={styles.action}>
            <Button
              label={t('rides.board.coming')}
              variant="secondary"
              loading={claiming}
              onPress={onClaim}
              accessibilityHint={t('rides.board.comingNote')}
            />
          </View>
        </View>
      )}

      {/* How many are coming, above the button and only for somebody else's van.
          Chips rather than a number field: this is a decision with five answers, and
          at a taxi stand in winter a keyboard is the wrong thing to open.

          "Just me" is already chosen, so the common case stays one tap — pressing the
          button is the whole interaction. A group costs one more. It sits after the
          actions in the tree and is drawn above them, because the button is what the
          eye goes to and the count is what it falls back to. */}
      {!mine ? (
        <View style={styles.party}>
          {PARTY_SIZES.map((size) => (
            <Chip
              key={size}
              label={size === 1 ? t('rides.board.justMe') : String(size)}
              selected={party === size}
              onPress={() => onParty(size)}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/**
 * Five answers and no more.
 *
 * Past five it stops being "we are going together" and becomes a vanload, which is a
 * phone call to the driver rather than a tap. The server caps a claim at eight anyway;
 * the screen offers the sizes a shared taxi actually fills with.
 */
const PARTY_SIZES = [1, 2, 3, 4, 5] as const;

const styles = StyleSheet.create({
  away: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingTop: space.xs },
  awayText: { fontFamily: fontFamily.semibold },
  party: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingTop: space.sm },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: layout.tap,
  },
  route: { flex: 1, fontFamily: fontFamily.semibold, fontWeight: '600' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  fare: { fontFamily: fontFamily.semibold, fontWeight: '600', paddingTop: space.xs },
  actions: { flexDirection: 'row', gap: space.xs, paddingTop: space.xs },
  action: { flex: 1 },
  yours: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingTop: space.xs },
  yoursText: { fontFamily: fontFamily.semibold, fontWeight: '600' },
});
