-- ============================================================================
-- SEC-05: a tenant admin of ANY tenant could upload over, change or delete EVERY
-- tenant's files in the tenant-assets bucket (logos). The three policies are kept
-- and now also require the object's first folder to be the caller's own tenant.
-- Repo: kisan-command-center-nexus. NOT APPLIED - review, run one statement at a time.
--
-- Both folder shapes in use are accepted:
--   tenant-<tenant id>/...  (SaaS Admin onboarding branding step; all 6 objects today)
--   <tenant id>/...         (Tenant Portal > Settings > Organization > Branding)
--
-- Can affect: Tenant Portal logo upload (Settings > Organization > Branding);
-- SaaS Admin onboarding branding step. Super admins are unaffected (they use the
-- separate "Authenticated users can ... tenant assets" policies with is_super_admin()).
-- Farmer App only reads (public bucket) - unaffected.
-- Re-test: as a tenant admin upload a new logo in the Tenant Portal; in SaaS Admin
-- run the onboarding branding step for a test tenant.
-- ============================================================================

ALTER POLICY "Tenant admins can upload assets" ON storage.objects
  WITH CHECK (
    bucket_id = 'tenant-assets'
    AND auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.user_tenants ut
      WHERE ut.user_id = auth.uid()
        AND ut.is_active = true
        AND ut.role = ANY (ARRAY['tenant_owner'::public.user_role, 'tenant_admin'::public.user_role])
        AND (storage.foldername(name))[1] IN ('tenant-' || ut.tenant_id::text, ut.tenant_id::text)
    )
  );

ALTER POLICY "Tenant admins can update assets" ON storage.objects
  USING (
    bucket_id = 'tenant-assets'
    AND auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.user_tenants ut
      WHERE ut.user_id = auth.uid()
        AND ut.is_active = true
        AND ut.role = ANY (ARRAY['tenant_owner'::public.user_role, 'tenant_admin'::public.user_role])
        AND (storage.foldername(name))[1] IN ('tenant-' || ut.tenant_id::text, ut.tenant_id::text)
    )
  );

ALTER POLICY "Tenant admins can delete assets" ON storage.objects
  USING (
    bucket_id = 'tenant-assets'
    AND auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.user_tenants ut
      WHERE ut.user_id = auth.uid()
        AND ut.is_active = true
        AND ut.role = ANY (ARRAY['tenant_owner'::public.user_role, 'tenant_admin'::public.user_role])
        AND (storage.foldername(name))[1] IN ('tenant-' || ut.tenant_id::text, ut.tenant_id::text)
    )
  );

-- ROLLBACK (same three statements with the folder line removed), e.g.:
--   ALTER POLICY "Tenant admins can delete assets" ON storage.objects
--     USING (((bucket_id = 'tenant-assets'::text) AND (auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1 FROM user_tenants ut
--       WHERE ((ut.user_id = auth.uid()) AND (ut.is_active = true)
--         AND (ut.role = ANY (ARRAY['tenant_owner'::user_role, 'tenant_admin'::user_role])))))));
