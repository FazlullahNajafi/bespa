import { supabase } from '@/lib/supabase';
import { toErrorCode, type ErrorCode } from '@/lib/errors';

/**
 * Auth calls (spec 01.5, 10.0 #1).
 *
 * Screens never touch `supabase` directly — they call these, which return a discriminated
 * result rather than throwing. Auth failures are an expected outcome of a form, not an
 * exception, and a wrong password should not travel through an error boundary.
 *
 * Phone verification is deliberately absent here. It is a separate, later step against a
 * provider whose DLT registration has a multi-week lead time, and a user who cannot
 * receive an SMS must still be able to reach the app.
 */
export type AuthResult =
  | { ok: true; needsEmailConfirmation: boolean }
  | { ok: false; code: ErrorCode };

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) return { ok: false, code: toErrorCode(error) };
  return { ok: true, needsEmailConfirmation: false };
}

export async function signUp(
  email: string,
  password: string,
  fullName: string,
): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    // Read by the handle_new_user() trigger, which creates the profile, privacy and
    // private rows in one transaction — so there is no window where a signed-in user
    // has no profile.
    options: { data: { full_name: fullName.trim() } },
  });

  if (error) return { ok: false, code: toErrorCode(error) };

  // With email confirmation on, Supabase returns a user but no session.
  return { ok: true, needsEmailConfirmation: !data.session };
}

/**
 * Confirming an email address with a six-digit code (spec 01.5).
 *
 * **A code rather than the link Supabase sends by default**, and the reason is the
 * handset. A confirmation link opens Chrome, authenticates there, and leaves the person
 * looking at a web page while the app they were signing up in sits behind it still
 * signed out — the same shape of dead end the DigiLocker callback used to produce. A
 * code never leaves the screen they are already on, survives being read aloud from
 * another family member's phone, and works when the mail app and the browser disagree
 * about which app owns a link.
 *
 * The code is the `{{ .Token }}` of the same email Supabase already sends. Both reach
 * the same `verifyOtp`; only the template decides which the reader gets. If the template
 * has not been changed the mail will still contain a link and no digits, and the screen
 * will be asking for something that is not there — which is why
 * `docs/turning-on-email-codes.md` exists and why this says so here.
 *
 * A successful verification returns a session: the person is signed in, not merely
 * confirmed, so nothing asks them for the password they typed ninety seconds ago.
 */
export async function verifyEmailCode(email: string, code: string): Promise<AuthResult> {
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: code.trim(),
    type: 'signup',
  });

  if (error) return { ok: false, code: toErrorCode(error) };
  return { ok: true, needsEmailConfirmation: false };
}

/**
 * Send the confirmation email again.
 *
 * Needed far more often than it looks: the first one lands in spam, or the person typed
 * their address wrong and has to start again, or they left it a day and the code has
 * expired. Without this the only route back is deleting the account.
 */
export async function resendEmailCode(email: string): Promise<AuthResult> {
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() });

  if (error) return { ok: false, code: toErrorCode(error) };
  return { ok: true, needsEmailConfirmation: true };
}

/**
 * Begin a password reset (spec 01.5).
 *
 * `resetPasswordForEmail` is the same call whether the template sends a link or a code;
 * what comes back to the app is a `recovery` OTP either way. No `redirectTo` is passed
 * deliberately — a redirect is what makes the browser the place the reset finishes, and
 * on a 2 GB handset with three browsers installed that is a coin toss.
 *
 * **It answers the same whether or not the address has an account.** That is Supabase's
 * behaviour and it is the right one: an endpoint that says "no such user" is an endpoint
 * that enumerates a village's email addresses for anybody who asks.
 */
export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());

  if (error) return { ok: false, code: toErrorCode(error) };
  return { ok: true, needsEmailConfirmation: true };
}

/**
 * Finish a password reset: check the code, then set the new password.
 *
 * Two calls, and the order is forced. `verifyOtp` with `type: 'recovery'` returns a
 * session, and `updateUser` needs that session to exist — there is no way to set a
 * password by presenting a code alone.
 *
 * **The session is what makes the second failure dangerous.** The moment `verifyOtp`
 * succeeds, `onAuthStateChange` fires, the root layout's gate sees a session and routes
 * away from the reset screen. `updateUser` is still in flight at that point, so if it
 * fails there is no longer a screen to report it on: the person lands in the app
 * believing their password changed when it did not, and discovers otherwise on their
 * next sign-in — on a different device, probably weeks later.
 *
 * So a failed `updateUser` signs them back out. Being returned to the sign-in screen
 * with the old password still working is a state they can read and act on; being quietly
 * admitted with a password they think they replaced is not. The sign-out is deliberate
 * and must not be "tidied away" as redundant.
 */
export async function resetPassword(
  email: string,
  code: string,
  password: string,
): Promise<AuthResult> {
  const { error: verifyError } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: code.trim(),
    type: 'recovery',
  });

  if (verifyError) return { ok: false, code: toErrorCode(verifyError) };

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    // See above: the recovery session already exists, so without this the person is
    // left signed in and told nothing.
    await supabase.auth.signOut();
    return { ok: false, code: toErrorCode(error) };
  }

  return { ok: true, needsEmailConfirmation: false };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
