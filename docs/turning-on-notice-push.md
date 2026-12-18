# Turning on notice push

Two repository secrets, set once. Until they exist the scheduled jobs do nothing: no
notice reaches a phone as a notification, and the request that stops a free Supabase
project from pausing is never made.

They were missing from 2 November 2026 until this was written, and nothing said so —
every run failed in four seconds and the mail said only that a run had failed.

## What you need

**`SUPABASE_URL`** — not a secret, but the jobs read it from the same place:

```
https://oibfmuwjzzbqtybwafxa.supabase.co
```

**`SUPABASE_SERVICE_KEY`** — the `sb_secret_…` key, from the Supabase dashboard:
Project Settings → API keys. It is the only key that may read a push token, which is
exactly why it is dangerous: it maps to `service_role` and walks past every row-level
rule in the database. It belongs in GitHub's secret store and **nowhere in the
repository, `.env`, or an EAS build**.

Do not use the `sb_publishable_…` key. The job now refuses it by name, because with it
every send would find nothing to do while looking perfectly healthy.

## Setting them

On GitHub, in the `bespa` repository:

**Settings → Secrets and variables → Actions → New repository secret.**

Add `SUPABASE_URL`, then `SUPABASE_SERVICE_KEY`. Repository secrets, not environment
secrets — the workflows ask for them by plain name.

## Checking it worked

**Actions → Daily notices → Run workflow**, with `dry_run` ticked. A dry run sends
nothing and records nothing; it prints what it would have done.

The first step is "Check configuration". It prints the URL and describes the key by its
length and prefix without ever printing it, so a key that is set but wrong is
distinguishable from one that is missing — both otherwise fail in the same second.

If something is missing, the job summary says which, and says it on the run's own page
rather than in a log that needs signing in to read.

## Why the two jobs behave differently when unconfigured

`Announce notices` runs every quarter hour and **stops quietly**. Setting a secret is a
thing you do once, and ninety-six failure mails a day about it is not a signal.

`Daily notices` runs once a day and **fails loudly**, so it cannot be forgotten.


## It no longer waits for GitHub (added 2026-12-18)

The quarter-hourly job never ran quarter-hourly. On 18 December its last twelve runs
were 193, 249, 264, 388, 400, 250, 421, 648, 1064, 1283 and 835 minutes apart — GitHub
delays and drops scheduled runs on a repository with little activity. A notice could
sit most of a day, which is worse than the daily mirror the job was built to beat.

So the database now sends it the moment a notice is written. A trigger on `notices`
calls the `notice-push` edge function, which does exactly what
`scripts/send-notice-push.py` does: reads `notice_push_queue`, sends to Expo, drops a
token Expo says is dead, and calls `record_notice_push`.

**The scheduled job stays, and that is the point.** The trigger gives speed; the cron
gives certainty. A `pg_net` request is fire-and-forget, the function can be cold, and
two publishes seconds apart can race so one drain misses the other's row. Every one of
those is picked up by the next scheduled run, because the notice still has no
`pushed_at`. Do not switch the workflow off.

### What is configured, and where

Three things, none of them in the repository:

| Thing | Where | What it is |
|---|---|---|
| `NOTICE_PUSH_SECRET` | Supabase → Edge Functions → Secrets | A random string. The only thing the trigger proves to the function. |
| `notice_push_secret` | Vault | The same string, read by the trigger. |
| `notice_push_url` | Vault | `https://<project>.supabase.co/functions/v1/notice-push` |

The function is deployed `--no-verify-jwt`, because the caller is Postgres and not a
signed-in user. It is not open: with no `NOTICE_PUSH_SECRET` set it answers 503 to
everybody, and with the wrong header 401. The secret grants one thing — "drain the
queue" — rather than the service key, which grants everything. The service key is never
passed by the trigger at all; Supabase injects it into the function's own environment.

**A project with no Vault entries still works.** The trigger reads them, finds nothing
and returns, so publishing is never blocked by missing configuration — the scheduled
job delivers as before. That is asserted in `supabase/tests/notice_push.test.sql`.

### Checking it

Poke the function directly. An empty queue is the normal answer and sends nothing:

```bash
curl -s -X POST "https://<project>.supabase.co/functions/v1/notice-push" \
  -H "x-bespa-push-secret: <the secret>"
# {"sent":0,"notices":0}
```

To prove the *trigger* without publishing anything, insert a notice and roll back —
`pg_net` queues into a transactional table, so a rollback cancels the request:

```sql
begin;
insert into notices (geo_unit_id, title, body, category, published_by, source)
values (...);
select count(*) from net.http_request_queue;  -- 1
rollback;
```

### To rotate the secret

Set the new value in both places, in this order — function first, so there is never a
moment when the trigger sends a secret the function has not got:

```bash
npx supabase secrets set NOTICE_PUSH_SECRET=<new>
```

```sql
select vault.update_secret(
  (select id from vault.secrets where name = 'notice_push_secret'), '<new>');
```

`supabase secrets list` prints a SHA-256 of each stored value, so the two can be
compared without either being revealed. Do that: `secrets set` has silently taken one
of two values on this project before.
