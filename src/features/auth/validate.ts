/**
 * Form validation as pure functions returning i18n keys — no React, no rendering, so the
 * rules are unit-testable on their own.
 *
 * Kept deliberately dependency-free. Two forms with three fields do not justify
 * react-hook-form plus zod; those arrive with the forms that genuinely need them (place
 * submission, trip creation), not before.
 */

export const MIN_PASSWORD_LENGTH = 8;

/**
 * Intentionally permissive. Strict email regexes reject valid addresses, and the
 * authoritative check is the confirmation email actually arriving — this only catches
 * obvious typos before a round-trip.
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | undefined {
  const email = value.trim();
  if (!email) return 'auth.validation.emailRequired';
  if (!EMAIL.test(email)) return 'auth.validation.emailInvalid';
  return undefined;
}

export function validatePassword(value: string): string | undefined {
  if (!value) return 'auth.validation.passwordRequired';
  if (value.length < MIN_PASSWORD_LENGTH) return 'auth.validation.passwordTooShort';
  return undefined;
}

export function validateName(value: string): string | undefined {
  if (!value.trim()) return 'auth.validation.nameRequired';
  return undefined;
}

/**
 * The length of Supabase's `{{ .Token }}` is a project setting, not a constant: the
 * dashboard allows six to ten and the hosted project was issuing EIGHT while this file
 * said six. The field capped input at six and the validator refused anything else, so
 * every code arrived unenterable — a screen that rendered perfectly and could never
 * work, which is the failure mode this repo keeps meeting.
 *
 * So the app accepts the range the server can send and lets the server be the judge of
 * the digits. `CODE_MAX_LENGTH` sizes the field; it is not a claim about the setting.
 */
export const CODE_MIN_LENGTH = 6;
export const CODE_MAX_LENGTH = 10;

/**
 * An email code.
 *
 * Non-digits are stripped before this is called rather than rejected, because the common
 * way a code arrives is pasted with a space or a stray letter from the surrounding
 * sentence, and refusing that teaches people the field is broken. Below the minimum they
 * are still typing; past the maximum they have caught something else from the email.
 */
export function validateCode(value: string): string | undefined {
  const digits = value.replace(/\D/g, '');
  if (!digits) return 'auth.validation.codeRequired';
  if (digits.length < CODE_MIN_LENGTH || digits.length > CODE_MAX_LENGTH) {
    return 'auth.validation.codeLength';
  }
  return undefined;
}
