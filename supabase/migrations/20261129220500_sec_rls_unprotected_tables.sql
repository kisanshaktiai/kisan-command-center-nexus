-- ============================================================================
-- SEC-14: two application tables had row level security OFF with full anon grants,
-- so anyone with the public key could insert, change or delete rows.
-- Repo: kisan-command-center-nexus. NOT APPLIED - review, run one block at a time.
-- ============================================================================

-- BLOCK 1 + 2 (run 2 immediately after 1): seed-rate standards stay readable by
-- everyone (reference data), but only the service role can write.
-- Can affect: Farmer App crop schedule generation (reads seed rates through edge
-- functions / database functions). Re-test: generate one schedule on a test land.
ALTER TABLE public.crop_seed_rate_standard ENABLE ROW LEVEL SECURITY;

CREATE POLICY crop_seed_rate_standard_read_all ON public.crop_seed_rate_standard
  FOR SELECT TO anon, authenticated USING (true);

-- BLOCK 3: the February-2027 partition was created by the monthly job without the
-- protection its sibling partitions have. Like them it gets RLS on and no policy of
-- its own (rows are reached through the parent table env_observations, whose
-- policies apply).
-- Can affect: nothing today (partition is for a future month).
ALTER TABLE public.env_observations_202702 ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.env_observations_202702 FROM anon;

-- BLOCK 4: make the monthly job create future partitions already protected. This is
-- the live function body with TWO lines added (ENABLE RLS, REVOKE anon); nothing else
-- is changed.
CREATE OR REPLACE FUNCTION public.ensure_env_partitions()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  i int; p_start date; p_end date; p_name text;
BEGIN
  FOR i IN 0..3 LOOP
    p_start := date_trunc('month', now())::date + (i || ' month')::interval;
    p_end := (p_start + interval '1 month')::date;
    p_name := format('env_observations_%s', to_char(p_start, 'YYYYMM'));
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relname = p_name AND n.nspname = 'public'
    ) THEN
      EXECUTE format(
        'CREATE TABLE public.%I PARTITION OF public.env_observations FOR VALUES FROM (%L) TO (%L)',
        p_name, p_start, p_end
      );
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', p_name);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon', p_name);
      EXECUTE format('GRANT SELECT ON public.%I TO authenticated', p_name);
      EXECUTE format('GRANT ALL ON public.%I TO service_role', p_name);
    END IF;
  END LOOP;
END;
$function$;

-- VERIFY:
--   SELECT relname, relrowsecurity FROM pg_class
--   WHERE relname IN ('crop_seed_rate_standard','env_observations_202702');
--
-- ROLLBACK:
--   ALTER TABLE public.crop_seed_rate_standard DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE public.env_observations_202702 DISABLE ROW LEVEL SECURITY;
--   (ensure_env_partitions: re-run CREATE OR REPLACE without the two added lines.)
