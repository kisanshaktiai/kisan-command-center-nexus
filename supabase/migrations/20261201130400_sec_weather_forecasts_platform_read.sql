-- Group 4 of 4: weather forecasts (audit plan 3.6, SEC-15).
-- Before: readable by everyone, including the public key. Farmers get weather through the
-- Farmer App's edge functions (service role), so the browser does not need this table.
-- Who can read now: any active platform staff member (is_admin_user()); no admin screen reads it today.
--
-- Evidence (2026-12-01): no browser code in the Farmer App (both branches), Tenant Portal or
-- SaaS Admin Portal reads weather_forecasts; the Farmer App's functions read it with the service role.
-- Changes one existing policy in place. Nothing is dropped.
--
-- Undo (reviewable, not run):
--   ALTER POLICY "Anyone can view weather forecasts" ON public.weather_forecasts TO public USING (true);

ALTER POLICY "Anyone can view weather forecasts" ON public.weather_forecasts TO authenticated
  USING ((SELECT public.is_admin_user()));
