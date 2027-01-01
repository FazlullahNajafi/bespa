import { useRouter } from 'expo-router';
import { I18nManager, StyleSheet, Text, View } from 'react-native';

import i18n, { useTranslation } from '@/i18n';
import { Avatar } from '@/components/avatar';
import { BuildStamp } from '@/components/build-stamp';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { PendingChip } from '@/components/pending-chip';
import { Screen } from '@/components/screen';
import { StatusPill } from '@/components/status-pill';
import { useGeoUnit } from '@/api/geo';
import { useAvatarUrl, useMyPrivate, useMyProfile } from '@/api/profile';
import { labelFor } from '@/lib/occupations';
import { useSession } from '@/store/session';
import { fontFamily, space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * Profile (spec 03.6).
 *
 * Spec 03.6 lists nine sections. Two are here — Edit profile and Privacy — because the
 * other seven have nothing behind them yet: bookings, reported issues and contributions
 * arrive with Transport and Civic, and Delete account is an edge function in Phase 3
 * (spec 10.8). Language joined them once there were translations to choose between. A row that leads nowhere is the fake data spec 01.8 #4
 * rules out, so they land as their features do.
 *
 * Sign out is not in the spec's list. It is here because there was no way to leave a
 * session at all, which on a shared phone is not a missing convenience.
 */
export default function ProfileScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();

  const { session, signOut } = useSession();
  const profile = useMyProfile(session?.user.id);
  const avatarUrl = useAvatarUrl(profile.data?.avatar_path);
  const priv = useMyPrivate(session?.user.id);

  // `reviews_drivers()` on the server is the authority; this only decides whether to
  // draw the row. Read from `roles` rather than from a grant: `district_admin` and
  // `super_admin` are the two roles with no geography attached, which is exactly why
  // they are the ones that may judge a licence.
  const roles = profile.data?.roles ?? [];
  const canReviewDrivers =
    roles.includes('district_admin') || roles.includes('super_admin');
  const village = useGeoUnit(profile.data?.village_id);

  const name = profile.data?.full_name?.trim() || '';
  const occupation = labelFor(profile.data?.occupation ?? null, t);

  const memberSince = profile.data?.created_at
    ? new Date(profile.data.created_at).toLocaleDateString(i18n.language, {
        month: 'long',
        year: 'numeric',
      })
    : null;

  return (
    <Screen>
      <PendingChip />

      <View style={styles.identity}>
        {name ? (
          <Avatar
            name={name}
            size={64}
            standalone
            uri={avatarUrl.data}
            preset={profile.data?.avatar_preset}
          />
        ) : null}
        <View style={styles.identityText}>
          <Text style={[type.display, { color: colors.text }]} numberOfLines={2}>
            {name}
          </Text>
          <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
            {occupation ?? t('profile.noOccupation')}
          </Text>
        </View>
      </View>

      <Card>
        <View style={styles.factRow}>
          <Icon name="home" size={18} color={colors.textSecondary} />
          <Text style={[type.bodySmall, styles.factLabel, { color: colors.textSecondary }]}>
            {t('profile.sections.village')}
          </Text>
          <Text style={[type.bodySmall, styles.factValue, { color: colors.text }]}>
            {village.data?.name_en ?? '—'}
          </Text>
        </View>

        {/* The number is shown to its owner in full — this screen is the one place it is
            not subject to a privacy setting. The pill beside it is not decoration: until
            an SMS provider exists, nothing in the app can verify a number, and
            `is_phone_verified()` is what gates posting later.

            On two lines rather than one, unlike the village above it. A label, a
            13-character number and a pill do not fit across a 360dp phone: laid out as
            one row they fight for the same space, and the number loses — it rendered as
            an empty column with the pill squeezed onto the line above. */}
        {priv.data?.phone ? (
          <View style={styles.phoneBlock}>
            <View style={styles.factRow}>
              <Icon name="phone" size={18} color={colors.textSecondary} />
              <Text style={[type.bodySmall, { color: colors.textSecondary }]}>
                {t('profile.edit.phone')}
              </Text>
            </View>
            <View style={styles.phoneValueRow}>
              <Text style={[type.body, styles.phoneValue, { color: colors.text }]}>
                {priv.data.phone}
              </Text>
              {priv.data.phone_verified ? null : (
                <StatusPill label={t('profile.edit.unverified')} tone="warning" />
              )}
            </View>
          </View>
        ) : null}

        {memberSince ? (
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            {t('profile.memberSince', { date: memberSince })}
          </Text>
        ) : null}
      </Card>

      {profile.data?.bio ? (
        <Card>
          <Text style={[type.bodySmall, { color: colors.text }]}>{profile.data.bio}</Text>
        </Card>
      ) : null}

      <View style={styles.rows}>
        <ListRow
          title={t('profile.sections.editProfile')}
          subtitle={t('profile.sections.editProfileHint')}
          leading={<Icon name="edit" size={20} color={colors.primary} />}
          drills
          onPress={() => router.push('/profile/edit')}
        />
        <ListRow
          title={t('profile.sections.privacy')}
          subtitle={t('profile.sections.privacyHint')}
          leading={<Icon name="shield" size={20} color={colors.primary} />}
          drills
          onPress={() => router.push('/profile/privacy')}
        />
        <ListRow
          title={t('profile.sections.language')}
          subtitle={t('profile.sections.languageHint')}
          leading={<Icon name="globe" size={20} color={colors.primary} />}
          drills
          onPress={() => router.push('/profile/language')}
        />
        <ListRow
          title={t('profile.sections.theme')}
          subtitle={t('profile.sections.themeHint')}
          leading={<Icon name="sun" size={20} color={colors.primary} />}
          drills
          onPress={() => router.push('/profile/theme')}
        />

        {/* Only for the two roles that are deliberately not pinned to a geography.
            A panchayat admin administers a village and a driving licence is not a
            village matter, so this row does not appear for one — the server refuses
            them either way, and a row that leads to a refusal is worse than no row. */}
        {canReviewDrivers ? (
          <ListRow
            title={t('driver.queue')}
            subtitle={t('driver.queueHint')}
            leading={<Icon name="car" size={20} color={colors.primary} />}
            drills
            onPress={() => router.push('/driver/review')}
          />
        ) : null}
      </View>

      <Button
        label={t('profile.sections.signOut')}
        variant="ghost"
        onPress={() => void signOut()}
      />

      <BuildStamp />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  identityText: { flex: 1, gap: 2 },
  factRow: {
    // Icon on the left in Urdu too, as in `list-row.tsx`.
    flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  factLabel: { flexShrink: 0 },
  /**
   * `marginStart: 'auto'` rather than `flex: 1`, and the difference is two lines of
   * Urdu. `flex: 1` sets a flex basis of 0 and grows into the row's free space, so the
   * value claimed it before the label was laid out: measured on the device, `آپ کا
   * گاؤں` was given 116px where it needs about 200 and wrapped onto a second line,
   * while `Gongma Minjee` sat in 404px with the gap between them empty.
   *
   * An auto margin absorbs the slack instead of an item growing into it, so both keep
   * their content width and the value still sits at the far end. `flexShrink: 1` is
   * what yields if a long village name and a long label genuinely do not fit, and it
   * yields on the Latin side, where wrapping costs nothing — a wrapped Nastaliq label
   * is the thing to avoid.
   *
   * `textAlign: 'right'` is gone with it: it was a physical direction that did not
   * mirror, and with the box now hugging its text there is nothing left to align.
   */
  factValue: { flexShrink: 1, marginStart: 'auto', fontFamily: fontFamily.semibold, fontWeight: '600' },
  phoneBlock: { gap: space.xs },
  phoneValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  phoneValue: { fontFamily: fontFamily.semibold, fontWeight: '600' },
  rows: { gap: space.sm },
});
