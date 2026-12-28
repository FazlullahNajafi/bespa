-- Translations a translator can edit on the website, that reach a phone without a build.
--
-- Until now a string's only route into the app was `scripts/i18n-export.py` →
-- spreadsheet → `i18n-import.py` → a JSON bundle → a commit → an OTA. That works, and
-- it is how the 155 Purgi strings got here, but every step needs this laptop. Purgi is
-- at 18%, Tibetan at 0%, and the person who can fix that lives in Kargil.
--
-- So: the bundles stay exactly as they are and remain the floor the app falls back to,
-- and this table is a layer the app lays over them at launch. Nothing here can make a
-- screen blank — a missing row means the bundled string, and a missing bundled string
-- means English.
--
-- ## Two tables, because the server has to be able to say no
--
-- `translation_keys` is `en.json`, pushed in by `scripts/sync-translation-keys.py`. It
-- is not decoration: without the English text the database cannot tell that a Purgi
-- phrase has dropped `{{count}}`, and a dropped placeholder renders "seats available"
-- with no number — which looks deliberate and is unreadable. `i18n-import.py` refuses
-- that, and so must this, or the website becomes the one way in that skips the check.

create table translation_keys (
  key          text primary key,
  english      text not null,
  /** The translator's context line, from the same export. */
  note         text,
  /** Extracted once here rather than re-parsed on every write. */
  placeholders text[] not null default '{}',
  synced_at    timestamptz not null default now()
);

comment on table translation_keys is
  'A mirror of en.json, pushed by scripts/sync-translation-keys.py. English is the '
  'source and is never edited here.';

create table translations (
  key        text not null references translation_keys(key) on delete cascade,
  locale     text not null,
  text       text not null,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now(),

  primary key (key, locale),
  -- English is the source, so it is not a translation and cannot be written here.
  constraint translations_locale_known
    check (locale in ('ur', 'bft-Latn', 'bft-Arab', 'bft-Tibt')),
  -- An empty string would ship a blank label. The way to say "not translated" is to
  -- have no row, exactly as an empty cell in the spreadsheet means no key in the bundle.
  constraint translations_not_blank check (btrim(text) <> '')
);

create index translations_locale_idx on translations (locale);

comment on table translations is
  'The layer the app lays over its bundled strings at launch. No row means the bundled '
  'string; no bundled string means English.';

alter table translation_keys enable row level security;
alter table translations enable row level security;

-- Readable by anyone signed in: these are the words on the screen, not a secret, and
-- the app fetches them on every launch. RLS without a GRANT is unreachable.
create policy translation_keys_readable on translation_keys for select to authenticated using (true);
create policy translations_readable on translations for select to authenticated using (true);
grant select on translation_keys to authenticated;
grant select on translations to authenticated;

-- No insert, update or delete grant on either. Writing goes through the functions
-- below, which check the role and the placeholders.

/**
 * What the dashboard lists: every key, its English, and what this locale has for it.
 *
 * A left join rather than two queries, because "translated" and "not translated" have
 * to arrive in one ordered list or the screen cannot show progress without counting
 * twice.
 */
create or replace function admin_list_translations(
  loc text, q text default null, missing_only boolean default false
)
returns table (
  key text, english text, note text, placeholders text[],
  text text, updated_at timestamptz, updated_by_name text
)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  perform assert_super_admin();
  return query
    select k.key, k.english, k.note, k.placeholders,
           t.text, t.updated_at, p.full_name
      from translation_keys k
      left join translations t on t.key = k.key and t.locale = loc
      left join profiles p on p.id = t.updated_by
     where (q is null or btrim(q) = ''
            or k.key ilike '%' || btrim(q) || '%'
            or k.english ilike '%' || btrim(q) || '%')
       and (not missing_only or t.text is null)
     order by k.key
     limit 500;
end $$;

/** How far each locale has got, for the dashboard's header. */
create or replace function admin_translation_progress()
returns table (locale text, done bigint, total bigint)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  perform assert_super_admin();
  return query
    select l.locale,
           (select count(*) from translations t where t.locale = l.locale),
           (select count(*) from translation_keys)
      from (values ('ur'), ('bft-Latn'), ('bft-Arab'), ('bft-Tibt')) as l(locale);
end $$;

/**
 * Save one phrase, or clear it.
 *
 * Blank clears rather than stores, because an empty string is a blank label on a screen
 * while a missing row is a fallback to English — the same rule `i18n-import.py` states
 * at the top, and the reason it writes nothing for an empty cell.
 *
 * The placeholder check is the whole reason `translation_keys` exists. It is here and
 * not only in the browser: a check that lives in the page is a check that an RPC call
 * walks straight past.
 */
create or replace function admin_set_translation(k text, loc text, phrase text default null)
returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  want text[];
  body text := btrim(coalesce(phrase, ''));
  miss text[];
begin
  perform assert_super_admin();

  select placeholders into want from translation_keys where key = k;
  if want is null then
    raise exception 'no such key: %', k using errcode = 'PT404';
  end if;

  if body = '' then
    delete from translations where key = k and locale = loc;
    return false;  -- cleared: the app falls back
  end if;

  select array_agg(w) into miss
    from unnest(want) as w
   where position('{{' || w || '}}' in body) = 0;

  if miss is not null then
    raise exception 'the translation drops %',
      (select string_agg('{{' || m || '}}', ', ') from unnest(miss) as m)
      using errcode = 'PT422';
  end if;

  insert into translations (key, locale, text, updated_by, updated_at)
  values (k, loc, body, (select auth.uid()), now())
  on conflict (key, locale)
    do update set text = excluded.text,
                  updated_by = excluded.updated_by,
                  updated_at = now();
  return true;
end $$;

/**
 * Replace the key mirror. Called only by the sync script, holding the secret key.
 *
 * A key that leaves `en.json` takes its translations with it, by the cascade: a string
 * no screen asks for is dead weight, and leaving it would let the table drift from the
 * app silently, which is the failure `i18n-import.py` refuses a stale sheet to avoid.
 */
create or replace function sync_translation_keys(rows jsonb)
returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare n bigint;
begin
  insert into translation_keys (key, english, note, placeholders, synced_at)
  select r->>'key', r->>'english', r->>'note',
         coalesce((select array_agg(value::text) from jsonb_array_elements_text(r->'placeholders')), '{}'),
         now()
    from jsonb_array_elements(rows) as r
  on conflict (key) do update
    set english = excluded.english,
        note = excluded.note,
        placeholders = excluded.placeholders,
        synced_at = now();

  delete from translation_keys
   where key not in (select r->>'key' from jsonb_array_elements(rows) as r);

  select count(*) into n from translation_keys;
  return n;
end $$;

-- `revoke from public` leaves Supabase's explicit anon grant in place; anon is named.
-- The three admin functions keep `authenticated` because the administrator is one and
-- the check is in the body. `sync_translation_keys` keeps neither: its caller is a
-- script holding the secret key, so for that one the GRANT *is* the security.
do $$
declare f text;
begin
  foreach f in array array[
    'admin_list_translations(text, text, boolean)',
    'admin_translation_progress()',
    'admin_set_translation(text, text, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  execute 'revoke execute on function sync_translation_keys(jsonb) from public, anon, authenticated';
end $$;
