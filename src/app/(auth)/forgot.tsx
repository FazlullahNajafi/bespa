import { useState } from 'react';
import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { requestPasswordReset, resetPassword } from '@/api/auth';
import {
  CODE_MAX_LENGTH,
  validateCode,
  validateEmail,
  validatePassword,
} from '@/features/auth/validate';
import { space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * Resetting a forgotten password (spec 01.5).
 *
 * **Two steps on one screen, not two routes.** The second step needs the address from
 * the first, and a navigation between them is a place to lose it — to a back gesture, to
 * the app being swapped out while the person goes to read their mail, to Android killing
 * the process on a 2 GB handset. Keeping both in one component means the address is
 * still in hand when the code arrives.
 *
 * **The code and the new password are asked for together.** Supabase cannot set a
 * password from a code alone: verifying returns a session and `updateUser` needs it. Two
 * separate submissions would mean a person can verify, be signed in, and then abandon
 * the screen believing their password changed when it did not.
 *
 * **The request step always reports success.** Supabase answers the same for an address
 * with an account and one without, and this does not improve on that: a screen that says
 * "no such user" hands anyone who asks a way to test which of a village's addresses are
 * registered.
 */
export default function ForgotScreen() {
  const { t } = useTranslation();
  const colors = useColors();

  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; code?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onRequest() {
    const problem = validateEmail(email);
    setErrors({ email: problem });
    setFormError(null);
    if (problem) return;

    setBusy(true);
    const result = await requestPasswordReset(email);
    setBusy(false);

    // Only a transport failure is worth reporting. "That address has no account" is
    // deliberately indistinguishable from success.
    if (result.ok) setSent(true);
    else setFormError(`errors.${result.code}`);
  }

  async function onReset() {
    const next = {
      code: validateCode(code),
      password: validatePassword(password),
    };
    setErrors(next);
    setFormError(null);
    if (next.code || next.password) return;

    setBusy(true);
    const result = await resetPassword(email, code.replace(/\D/g, ''), password);
    setBusy(false);

    // On success the session is already live and the root layout's gate takes over, the
    // same as any other sign-in. The flag is for the instant before that happens.
    if (result.ok) setDone(true);
    else setFormError(`errors.${result.code}`);
  }

  return (
    <Screen
      footer={
        <>
          <Button
            label={sent ? t('auth.forgot.setPassword') : t('auth.forgot.sendCode')}
            onPress={sent ? onReset : onRequest}
            loading={busy}
            disabled={busy || done}
          />
          <Link href="/(auth)/sign-in" style={styles.link}>
            <Text style={[type.bodySmall, { color: colors.primary }]}>
              {t('auth.forgot.remembered')}
            </Text>
          </Link>
        </>
      }
    >
      <View style={styles.header}>
        <Text style={[type.display, { color: colors.text }]}>{t('auth.forgot.title')}</Text>
        <Text style={[type.body, { color: colors.textSecondary }]}>
          {sent ? t('auth.forgot.sentBody', { email: email.trim() }) : t('auth.forgot.intro')}
        </Text>
      </View>

      {formError ? <Banner message={t(formError)} /> : null}

      <TextField
        label={t('auth.fields.email')}
        value={email}
        onChangeText={setEmail}
        error={errors.email ? t(errors.email) : undefined}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        // Locked once the code is on its way: the code was issued for this address, and
        // editing it here would fail with a message about the code being wrong.
        editable={!sent}
      />

      {sent ? (
        <>
          <TextField
            label={t('auth.verify.codeLabel')}
            value={code}
            onChangeText={(next) => setCode(next.replace(/\D/g, '').slice(0, CODE_MAX_LENGTH))}
            error={errors.code ? t(errors.code) : undefined}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={CODE_MAX_LENGTH}
          />
          <TextField
            label={t('auth.forgot.newPassword')}
            value={password}
            onChangeText={setPassword}
            error={errors.password ? t(errors.password) : undefined}
            hint={t('auth.validation.passwordTooShort')}
            secureTextEntry
            autoComplete="new-password"
          />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs },
  link: { alignSelf: 'center', paddingVertical: space.sm },
});
