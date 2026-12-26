import { useState } from 'react';
import { Link, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { resendEmailCode, verifyEmailCode } from '@/api/auth';
import { CODE_MAX_LENGTH, validateCode } from '@/features/auth/validate';
import { space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

/**
 * Confirming an email address with the code from the email (spec 01.5).
 *
 * This replaces a dead end. With confirmation required, sign-up used to finish on a
 * screen saying "check your email" and nothing else — the mail carried a link, the link
 * opened Chrome, and the person was authenticated in a browser while the app behind it
 * stayed signed out. On a handset with three browsers installed and a mail app that may
 * not be the one holding that address, that is where sign-up ended.
 *
 * **The address is carried in, not retyped.** It comes from the sign-up screen as a
 * route parameter: asking someone to type it a second time is a second chance to get it
 * wrong, and a mismatch here fails with a message about the code.
 *
 * **Resending is as prominent as verifying**, because the first mail not arriving is the
 * ordinary case rather than the exception — spam filtering, a slow relay, a typo in the
 * address. A screen that can only verify traps anyone whose code never came.
 */
export default function VerifyScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const params = useLocalSearchParams<{ email?: string }>();
  const email = typeof params.email === 'string' ? params.email : '';

  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sentAgain, setSentAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  async function onVerify() {
    const problem = validateCode(code);
    setFieldError(problem);
    setFormError(null);
    setSentAgain(false);
    if (problem) return;

    setBusy(true);
    const result = await verifyEmailCode(email, code.replace(/\D/g, ''));
    setBusy(false);

    // No navigation on success. The session arrives, the auth gate in the root layout
    // sees it and routes to the village picker — the same path every other sign-in
    // takes. Pushing a route from here would race that gate.
    if (!result.ok) setFormError(`errors.${result.code}`);
  }

  async function onResend() {
    setFormError(null);
    setSentAgain(false);
    setResending(true);
    const result = await resendEmailCode(email);
    setResending(false);

    if (result.ok) setSentAgain(true);
    else setFormError(`errors.${result.code}`);
  }

  return (
    <Screen
      footer={
        <>
          <Button
            label={t('auth.verify.action')}
            onPress={onVerify}
            loading={busy}
            disabled={busy || resending}
          />
          <Button
            label={t('auth.verify.resend')}
            variant="secondary"
            onPress={onResend}
            loading={resending}
            disabled={busy || resending}
          />
          <Link href="/(auth)/sign-in" style={styles.link}>
            <Text style={[type.bodySmall, { color: colors.primary }]}>
              {t('auth.signUp.toSignIn')}
            </Text>
          </Link>
        </>
      }
    >
      <View style={styles.header}>
        <Text style={[type.display, { color: colors.text }]}>{t('auth.verify.title')}</Text>
        <Text style={[type.body, { color: colors.textSecondary }]}>
          {t('auth.verify.body', { email })}
        </Text>
      </View>

      {formError ? <Banner message={t(formError)} /> : null}
      {sentAgain ? <Banner message={t('auth.verify.sentAgain')} tone="info" /> : null}

      <TextField
        label={t('auth.verify.codeLabel')}
        value={code}
        // Digits only as they type: the code is often pasted with a trailing space or
        // picked up with a word from the sentence around it, and silently keeping the
        // digits is kinder than an error that says the code is wrong when it is not.
        onChangeText={(next) => setCode(next.replace(/\D/g, '').slice(0, CODE_MAX_LENGTH))}
        error={fieldError ? t(fieldError) : undefined}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={CODE_MAX_LENGTH}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs },
  link: { alignSelf: 'center', paddingVertical: space.sm },
});
