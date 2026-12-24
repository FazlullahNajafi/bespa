import type { AuthError, PostgrestError } from '@supabase/supabase-js';

/**
 * Error mapping (spec 07.5).
 *
 * One rule, enforced here: a raw Postgres or GoTrue message never reaches a user. Those
 * strings are English-only, often leak schema detail, and read as a crash to someone
 * whose UI is in Urdu. Everything funnels through a stable machine string that maps to an
 * i18n key under `errors.*`.
 *
 * RPCs raise with their own machine strings (`seat_unavailable`, `hold_expired`,
 * `not_permitted`, `rate_limited`, `phone_unverified`); those pass straight through.
 */
export type ErrorCode =
  | 'offline'
  | 'invalid_credentials'
  | 'email_taken'
  | 'weak_password'
  | 'email_not_confirmed'
  | 'rate_limited'
  | 'not_permitted'
  | 'phone_unverified'
  | 'seat_unavailable'
  | 'hold_expired'
  | 'invalid_input'
  | 'invalid_code'
  | 'code_expired'
  | 'provider_failed'
  | 'unknown';

const KNOWN: ReadonlySet<string> = new Set<ErrorCode>([
  'offline',
  'invalid_credentials',
  'email_taken',
  'weak_password',
  'email_not_confirmed',
  'rate_limited',
  'not_permitted',
  'phone_unverified',
  'seat_unavailable',
  'hold_expired',
  'invalid_input',
  'invalid_code',
  'code_expired',
  'provider_failed',
  'unknown',
]);

/** GoTrue codes we have copy for. Anything else becomes `unknown`. */
const AUTH_CODES: Record<string, ErrorCode> = {
  invalid_credentials: 'invalid_credentials',
  user_already_exists: 'email_taken',
  email_exists: 'email_taken',
  weak_password: 'weak_password',
  email_not_confirmed: 'email_not_confirmed',
  over_request_rate_limit: 'rate_limited',
  over_email_send_rate_limit: 'rate_limited',
  // The two halves of a wrong code are worth separating: a typo asks for a retype, an
  // expiry asks for a new email. Telling someone to check their typing when the code
  // expired twenty minutes ago sends them round the same loop for ever.
  otp_expired: 'code_expired',
  otp_disabled: 'provider_failed',
};

/**
 * Connectivity detection has to cope with three different shapes, because the raw fetch
 * failure never reaches us intact:
 *
 *   - The browser throws `TypeError: "Failed to fetch"`; React Native throws
 *     `TypeError: "Network request failed"`. Note the word order differs — matching one
 *     phrasing silently misses the other platform.
 *   - supabase-js wraps both in `AuthRetryableFetchError`, so `instanceof TypeError` is
 *     already false by the time the app sees it. That wrapper carries `status: 0`.
 *
 * Getting this wrong is not cosmetic: an internet shutdown is routine in this region, and
 * "you're offline, we'll retry" versus "something went wrong" is the difference between a
 * user waiting and a user uninstalling (spec 01.8 #2).
 */
function isOffline(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (typeof error !== 'object' || error === null) return false;

  const { name, message, status } = error as {
    name?: unknown;
    message?: unknown;
    status?: unknown;
  };

  // supabase-js uses status 0 for "the request never left the device".
  if (status === 0) return true;
  if (typeof name === 'string' && /RetryableFetchError/i.test(name)) return true;

  return (
    typeof message === 'string' &&
    /failed to fetch|fetch failed|network request failed|network error|timeout|connection refused/i.test(
      message,
    )
  );
}

export function toErrorCode(error: unknown): ErrorCode {
  if (!error) return 'unknown';
  if (isOffline(error)) return 'offline';

  const code = (error as AuthError | PostgrestError & { code?: string })?.code;

  if (typeof code === 'string') {
    if (AUTH_CODES[code]) return AUTH_CODES[code];
    // RPCs raise their machine string as the errcode; accept it when we have copy.
    if (KNOWN.has(code)) return code as ErrorCode;
    // 42501 is insufficient_privilege — an RLS refusal.
    if (code === '42501') return 'not_permitted';
    // 22023 invalid_parameter_value — an RPC rejected an argument the client sent.
    if (code === '22023') return 'invalid_input';
    // PT409 — PostgREST reads the digits after `PT` as an HTTP status, so this is the
    // only way an RPC can raise a 409 Conflict. Two callers use it and they mean the
    // same thing: what you asked for was taken between reading and writing. For a seat
    // that is `book_seats`; for a place it is the 150 m duplicate prompt, which the
    // submit screen intercepts before this mapper ever sees it.
    if (code === 'PT409') return 'seat_unavailable';
  }

  const status = (error as { status?: number })?.status;
  if (status === 429) return 'rate_limited';
  if (status === 401 || status === 403) return 'not_permitted';

  return 'unknown';
}

/**
 * An edge function's own answer about why it refused.
 *
 * `functions.invoke` turns a non-2xx into an error whose response body is left unread, so
 * the machine string the function sent has to be pulled out of it deliberately. Without
 * this, every provider failure reads "Something went wrong" — which tells a driver nothing
 * about whether to wait, try again, or reach for the camera instead.
 *
 * Takes the parsed body and the status rather than a `Response`: the awaiting belongs to
 * the caller, and this stays a pure function that a test can reach.
 */
export function toFunctionErrorCode(body: unknown, status?: number): ErrorCode {
  const code = (body as { error?: unknown } | null | undefined)?.error;

  // Only codes we have copy for. A function that invents one must not put its own string
  // on a screen, which is the whole reason this file exists.
  if (typeof code === 'string' && KNOWN.has(code)) return code as ErrorCode;

  return toErrorCode({ status });
}

/** i18n key for an arbitrary error. Screens render `t(errorKey(e))`. */
export function errorKey(error: unknown): string {
  return `errors.${toErrorCode(error)}`;
}
