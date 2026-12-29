-- Close the two geo-name functions to PUBLIC, as every other admin function is.
--
-- 20261229140000 revoked from `anon, authenticated` by name and granted back to
-- `authenticated`, which left PostgreSQL's own default in place: EXECUTE to PUBLIC,
-- granted at creation. The ACL read
--
--   =X/postgres postgres=X/postgres service_role=X/postgres authenticated=X/postgres
--
-- where every other admin function reads
--
--   postgres=X/postgres authenticated=X/postgres service_role=X/postgres
--
-- — no leading `=X`, because 20261226120000 revoked from `public, anon` together.
--
-- Nothing was exposed: `assert_super_admin()` runs first in both bodies and an
-- unauthenticated caller has no `auth.uid()`, so the answer was always PT403. This is
-- the difference between a door that is locked and a door that is locked and also shut,
-- and the reason to care is that the October escalation came from reasoning about
-- intent rather than reading the ACL.
--
-- Note which revoke does what. `from public` removes PostgreSQL's creation-time default;
-- `from anon` removes Supabase's explicit grant, which `from public` cannot touch — the
-- trap migration 20261118060000 documents, and which costs nothing to repeat here.
revoke execute on function admin_list_geo_names() from public, anon;
revoke execute on function admin_set_geo_name(uuid, text) from public, anon;

grant execute on function admin_list_geo_names() to authenticated;
grant execute on function admin_set_geo_name(uuid, text) to authenticated;
