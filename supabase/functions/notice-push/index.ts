import { createClient } from 'jsr:@supabase/supabase-js@2';

/**
 * Send the pending notices to the phones they are addressed to, now.
 *
 * ## Why this exists beside the scheduled job
 *
 * `scripts/send-notice-push.py` has always done this work, driven by
 * `.github/workflows/announce.yml` on a cron asking for every fifteen minutes. (Not
 * written here as a cron expression: the slash-star of one closes a block comment, and
 * the deploy fails with a parse error pointing at prose.) The schedule is a lie: on
 * 2026-12-18 the last twelve runs of that workflow were 193, 249, 264, 388, 400, 250,
 * 421, 648, 1064, 1283 and 835 minutes apart — GitHub drops and delays scheduled runs
 * on a quiet repository. So a sarpanch's notice could sit for most of a day, which is
 * worse than the daily mirror it was built to beat.
 *
 * A trigger on `notices` calls this the moment one is published. The scheduled job
 * stays, and that is deliberate: this gives latency, the cron gives certainty. If a
 * `pg_net` request is dropped, if this function is cold and times out, or if two
 * publishes race and one drain misses the other's row, the next scheduled run picks it
 * up. Neither alone is both fast and sure.
 *
 * ## Who may call it
 *
 * Deployed `--no-verify-jwt`, because the caller is Postgres and not a signed-in user,
 * and gated instead on a shared secret the database keeps in Vault. The secret grants
 * exactly one thing — "drain the queue" — rather than the service key, which grants
 * everything. An unconfigured project refuses every call, which is the right way round.
 *
 * The push tokens themselves are read with the service key, which lives only in this
 * function's environment. `notice_push_queue` returns `expo_token` per user and its own
 * docstring says the secret key is the only key that may read one.
 */

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/** Expo's documented limit for one request. */
const BATCH = 100;

/** Matches the Android channels `registerForPushNotificationsAsync` creates. */
const DEFAULT_CHANNEL = 'notices';
const ALERT_CHANNEL = 'alerts';

type QueueRow = {
  notice_id: string;
  title: string;
  category: string;
  user_id: string;
  expo_token: string;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const expected = Deno.env.get('NOTICE_PUSH_SECRET');
  // No secret configured means no caller can be authenticated, so refuse rather than
  // allow: a deployment that has not been set up must not be an open endpoint.
  if (!expected) return json({ error: 'not_configured' }, 503);
  if (req.headers.get('x-bespa-push-secret') !== expected) {
    return json({ error: 'not_permitted' }, 401);
  }

  const db = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const { data, error } = await db.rpc('notice_push_queue', { max_age_days: 3 });
  if (error) return json({ error: 'queue_unreadable', detail: error.message }, 500);

  const rows = (data ?? []) as QueueRow[];
  if (rows.length === 0) return json({ sent: 0, notices: 0 });

  // One entry per notice, in the order the queue gave them: a village reading three
  // notifications should meet them in the order the district published them.
  const notices = new Map<string, { title: string; category: string; tokens: Set<string> }>();
  for (const row of rows) {
    const entry = notices.get(row.notice_id) ?? {
      title: row.title,
      category: row.category,
      tokens: new Set<string>(),
    };
    entry.tokens.add(row.expo_token);
    notices.set(row.notice_id, entry);
  }

  let sent = 0;
  let announced = 0;

  for (const [noticeId, notice] of notices) {
    const alert = notice.category === 'alert';
    const messages = [...notice.tokens].sort().map((token) => ({
      to: token,
      // The short word on top and the notice underneath: Android shows the title on
      // one line and expands the body, and these titles run long — a land acquisition
      // notice names a village, a form number and a tehsil.
      title: alert ? 'Alert' : 'New notice',
      body: notice.title,
      data: { url: `/notices/${noticeId}`, notice_id: noticeId },
      channelId: alert ? ALERT_CHANNEL : DEFAULT_CHANNEL,
      priority: alert ? 'high' : 'default',
    }));

    const tickets: { status?: string; details?: { error?: string } }[] = [];
    let delivered = true;

    for (let start = 0; start < messages.length; start += BATCH) {
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages.slice(start, start + BATCH)),
      });
      if (!response.ok) {
        // Leave `pushed_at` unset so the scheduled job retries this notice. Marking it
        // announced here would lose it silently, which is the one outcome worse than
        // being late.
        delivered = false;
        break;
      }
      const body = await response.json().catch(() => ({}));
      tickets.push(...((body.data ?? []) as typeof tickets));
    }

    if (!delivered) continue;

    // A dead token is dropped, not retried: Expo answers DeviceNotRegistered for an
    // uninstalled app, and keeping the row means pushing into the void every day.
    const dead = [...notice.tokens]
      .sort()
      .filter((_, i) => tickets[i]?.details?.error === 'DeviceNotRegistered');
    if (dead.length > 0) {
      await db.from('devices').delete().in('expo_token', dead);
    }

    sent += tickets.filter((ticket) => ticket.status === 'ok').length;
    const { error: recordError } = await db.rpc('record_notice_push', {
      p_notice_id: noticeId,
    });
    if (!recordError) announced += 1;
  }

  return json({ sent, notices: announced });
});
