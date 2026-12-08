-- 20261208160000_catalogue_image_import_key.sql
-- ALREADY APPLIED to the live project on 2026-12-08 (recorded here so the repo matches the database).
-- 1) Vault secret used by pg_net to call the catalogue-image-import edge function (value generated in the DB, never typed).
-- 2) get_sweep_key allow-list gains 'catalogue_image_import_key'; the three existing names and everything else are unchanged.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'catalogue_image_import_key',
       'Internal authorization secret for pg_net -> catalogue-image-import (master catalogue pack images)')
where not exists (select 1 from vault.secrets where name = 'catalogue_image_import_key');

CREATE OR REPLACE FUNCTION public.get_sweep_key(p_name text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault'
AS $function$
declare v text;
begin
  if p_name is null or p_name not in ('schedule_narrate_key','schedule_reconciler_key','proactive_evaluator_cron_key','catalogue_image_import_key') then
    return null;
  end if;
  select decrypted_secret into v from vault.decrypted_secrets where name = p_name limit 1;
  return v;
end;
$function$;
