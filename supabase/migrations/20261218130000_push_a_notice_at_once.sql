-- A notice should reach phones in seconds, not when GitHub gets round to it.
--
-- `.github/workflows/announce.yml` asks for every 15 minutes. It does not get it: on
-- 2026-12-18 the last twelve runs were 193, 249, 264, 388, 400, 250, 421, 648, 1064,
-- 1283 and 835 minutes apart, because GitHub drops and delays scheduled runs on a quiet
-- repository. The job exists because "a notice a sarpanch writes is useless the morning
-- after" — and at a real cadence of three to twenty-one hours it was not delivering
-- that, with a worst case slower than the daily mirror it was built to beat.
--
-- So the database calls the sender itself, the moment a notice lands.
--
-- ## The cron stays, and that is the design
--
-- This gives latency. The scheduled job gives certainty. A `pg_net` request is fire and
-- forget — nothing retries it, the function can be cold, and two publishes seconds
-- apart can race so that one drain misses the other's row. Every one of those is caught
-- by the next scheduled run, because `notice_push_queue` still has the notice and
-- `pushed_at` is still null. Neither mechanism alone is both fast and sure; together
-- they are.
--
-- ## Statement-level, not row-level
--
-- `import_official_notice` inserts a batch. A row trigger would fire the function once
-- per notice and have every call drain the same queue, which is wasted work and a race
-- with itself. The function drains everything pending, so one call per statement is
-- exactly right whether the statement wrote one notice or forty.
--
-- ## Configuration lives in Vault, not here
--
-- This file is in a public repository. The function's URL and its shared secret are
-- read from Vault by name, and an unconfigured project simply does not fire — the same
-- shape as the GitHub secrets, where "not set up" must be quiet and visible rather than
-- broken. `docs/turning-on-notice-push.md` is the operator's half.
create extension if not exists pg_net with schema extensions;

create or replace function notice_push_now()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  base_url text;
  secret   text;
begin
  -- Missing configuration is not an error. A village publishing a notice must not see
  -- a failure because an operator has not set a Vault entry, and the scheduled job
  -- still delivers it.
  select decrypted_secret into base_url
    from vault.decrypted_secrets where name = 'notice_push_url';
  select decrypted_secret into secret
    from vault.decrypted_secrets where name = 'notice_push_secret';

  if base_url is null or secret is null then
    return null;
  end if;

  perform net.http_post(
    url     := base_url,
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'x-bespa-push-secret', secret),
    body    := '{}'::jsonb,
    -- Short: the trigger is not waiting for the answer, and a long timeout only holds
    -- a worker open. The function does its own work regardless of who is listening.
    timeout_milliseconds := 5000
  );

  return null;
end $$;

comment on function notice_push_now is
  'Pokes the notice-push edge function after notices are written, so a notice arrives '
  'in seconds rather than whenever GitHub runs the cron. Silent and harmless when '
  'Vault holds no configuration.';

create trigger notices_push_at_once
  after insert on notices
  for each statement
  execute function notice_push_now();

-- Nothing but the trigger may call it: it is not a user-facing function and it holds
-- the shape of an outbound request.
revoke execute on function notice_push_now() from public, anon, authenticated;
