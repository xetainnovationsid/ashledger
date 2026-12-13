-- Least-privilege table grants for the AI worker (service_role). Idempotent.
--
-- service_role bypasses RLS but still needs table privileges. On a Supabase project where public tables are not
-- granted to it by default, the worker would fail with "permission denied". Grant only what it uses:
--   foto_bukti : read the storage path of the photo to describe
--   ai_job     : read the queue and record the outcome (claiming goes through ai_klaim_job, a security definer)
--   ai_saran   : write the suggestion; read it back for the report script
-- It never gets access to kejadian or komponen_kerugian through this migration.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select on foto_bukti to service_role;
    grant select, update on ai_job to service_role;
    grant select, insert on ai_saran to service_role;
  end if;
end $$;
