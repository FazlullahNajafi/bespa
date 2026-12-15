-- `record_digilocker_licence` was never granted to `service_role`, only revoked from
-- everyone else.
--
-- Its three sibling service-key functions — `notice_push_queue`, `record_notice_push`,
-- `forget_device_token` — and `import_official_notice` all carry an explicit
-- `grant execute ... to service_role`. The DigiLocker one did not, and leaned on
-- Supabase's default privileges to supply it instead.
--
-- That works until it does not. Those defaults differ by Postgres image: the one this
-- machine's CLI pulls grants nothing, so on a freshly reset database the ACL reads
-- `postgres=X/postgres` alone, and `digilocker-finish` calling the RPC with the secret
-- key would be refused — after the consent, after the document had been fetched and
-- stored, at the last step. The hosted project happens to have the grant because the
-- image that built it added one, which is luck rather than design, and would be lost the
-- day it was rebuilt.
--
-- Found by `function_grants.test.sql`, which asserts the secret key still works and
-- failed locally while passing in CI — the exact mirror of the divergence that found the
-- `anon` hole in 20261118060000. The lesson is the same one twice: state the grant,
-- never inherit it.

grant execute on function record_digilocker_licence(uuid, text, text, jsonb) to service_role;

comment on function record_digilocker_licence is
  'Edge-function entry point. Not grantable to authenticated: it writes `approved`. The '
  'grant to service_role is explicit, because default privileges for functions differ '
  'between Postgres images and an inherited grant is not a grant.';
