import { useState } from 'react';
import { Link } from 'expo-router';
import { Text, View, StyleSheet } from 'react-native';
import { useTranslation } from '@/i18n';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { GoogleMark } from '@/components/google-mark';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { signIn } from '@/api/auth';
import { signInWithGoogle } from '@/api/google';
import { validateEmail, validatePassword } from '@/features/auth/validate';
import { space, type } from '@/theme/tokens';
import { useColors } from '@/theme/use-scheme';

export default function SignInScreen() {
  const { t } = useTranslation();
  const colors = useColors();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  async function onGoogle() {
    setFormError(null);
    setGoogleBusy(true);
    const result = await signInWithGoogle();
    setGoogleBusy(false);

    // Backing out of the account picker is a decision, not a failure — showing an error
    // for it would be the app arguing with the user.
    if (!result.ok && !('cancelled' in result)) setFormError(`errors.${result.code}`);
  }

  async function onSubmit() {
    const next = {
      email: validateEmail(email),
      password: validatePassword(password),
    };
    setErrors(next);
    setFormError(null);
    if (next.email || next.password) return;

    setBusy(true);
    const result = await signIn(email, password);
    setBusy(false);

    // On success the auth listener in the session store fires and the root layout's gate
    // navigates — this screen does not route itself.
    if (!result.ok) setFormError(`errors.${result.code}`);
  }

  return (
    <Screen
      footer={
        <>
          <Button
            label={t('auth.signIn.action')}
            onPress={onSubmit}
            loading={busy}
            disabled={busy || googleBusy}
          />
          <Text style={[type.caption, styles.divider, { color: colors.textFaint }]}>
            {t('auth.signIn.or')}
          </Text>
          <Button
            label={t('auth.signIn.google')}
            leading={<GoogleMark />}
            onPress={onGoogle}
            variant="secondary"
            loading={googleBusy}
            disabled={busy || googleBusy}
          />
          <Link href="/(auth)/forgot" style={styles.link}>
            <Text style={[type.bodySmall, { color: colors.primary }]}>
              {t('auth.signIn.forgot')}
            </Text>
          </Link>
          <Link href="/(auth)/sign-up" style={styles.link}>
            <Text style={[type.bodySmall, { color: colors.primary }]}>
              {t('auth.signIn.toSignUp')}
            </Text>
          </Link>
        </>
      }
    >
      <View style={styles.header}>
        <Text style={[type.display, { color: colors.text }]}>{t('auth.signIn.title')}</Text>
        {/* The name, explained once, on the only screen everybody sees before they are
            anybody. "Bespa" is the Purgi word for traveller, and a villager opening an
            app named in their own language should be told so rather than left to
            wonder whether it is an English word they do not know. It sits above the
            subtitle because it is about the app, not about what to do next. */}
        <Text style={[type.bodySmall, { color: colors.primary }]}>
          {t('auth.signIn.tagline')}
        </Text>
        <Text style={[type.body, { color: colors.textSecondary }]}>
          {t('auth.signIn.subtitle')}
        </Text>
      </View>

      <TextField
        label={t('auth.fields.email')}
        value={email}
        onChangeText={setEmail}
        error={errors.email ? t(errors.email) : undefined}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        inputMode="email"
        textContentType="emailAddress"
      />

      <TextField
        label={t('auth.fields.password')}
        value={password}
        onChangeText={setPassword}
        error={errors.password ? t(errors.password) : undefined}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={onSubmit}
        returnKeyType="go"
      />

      {formError ? <Banner message={t(formError)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs },
  link: { paddingVertical: space.sm, textAlign: 'center' },
  divider: { textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.6 },
});
