# 06 — Fix batch 1 (prepared 2026-11-29, NOT yet deployed or applied)

**Repository for every file in this batch:** `kisanshaktiai/kisan-command-center-nexus` (SaaS Admin Portal), branch `SaaS-dashboard-3007`, built on commit `0f1c0eb`.
Each changed file is the real current file with only the fix applied. Nothing was deleted. Nothing in this batch has been deployed to Supabase or run against the database.

## 1. What this batch contains

### A. Edge functions (10 files) — deploy one at a time

| # | File (path in the repo) | Finding closed | What changed | Features to re-test after deploying it |
|---|---|---|---|---|
| 1 | `supabase/functions/payment-webhooks/index.ts` | SEC-01 | Razorpay signature is mandatory; gateway is decided by the signature header, not the query string; constant-time compare. | SaaS Admin: Billing Management. Tenant Portal: subscription status. Send a Razorpay test webhook from the Razorpay dashboard. |
| 2 | `supabase/functions/send-auth-email/index.ts` | SEC-02 | Caller must be the service role or a super admin; template variables are HTML-escaped. | SaaS Admin: Admin Users (invite, resend), onboarding "Users and roles". Tenant Portal: invite user. Confirm the mail arrives. |
| 3 | `supabase/functions/admin-utilities/index.ts` | SEC-03 | Bootstrap route asks the database (`is_bootstrap_required`) and is closed unless it answers true; the admin insert uses the real columns. | SaaS Admin: Tenant Management create form (e-mail validation), Platform Monitoring data button. |
| 4 | `supabase/functions/ndvi-insights/index.ts` | SEC-07 | Super admin or service role only. | SaaS Admin: Satellite / NDVI Operations. No caller exists in the Farmer App, Tenant Portal or NDVI pipeline repos. |
| 5 | `supabase/functions/mark-agricultural-tiles/index.ts` | SEC-08 | Super admin or service role only. | NDVI tile marking. The two cron jobs that called it are inactive. |
| 6 | `supabase/functions/ndvi-data-process/index.ts` | SEC-08 | Super admin or service role only. | NDVI processing trigger. |
| 7 | `supabase/functions/user-management/index.ts` | SEC-21 | `check-exists`, `get-by-email` and `get` now need a super admin (or service role). | SaaS Admin: tenant user e-mail check in Tenant details, lead conversion (calls it server-side), Edge Function Health Monitor. |
| 8 | `supabase/functions/create-tenant-with-admin/index.ts` | SEC-22, FUNC-03 | Owner password comes from the cryptographic random source and is never shown; the owner is e-mailed a real set-password link (existing `tenant_admin_invite` template through `send-auth-email`); `emailSent` reports the true result. | SaaS Admin: Tenant Management > create tenant. The new owner must receive the mail and be able to set a password. **Deploy after file 2.** |
| 9 | `supabase/functions/convert-lead-to-tenant/index.ts` | SEC-22 (logging part) | The temporary password is no longer written to the function log. | SaaS Admin: Lead Management > convert to tenant. |
| 10 | `supabase/functions/governance-hardening/index.ts` | FUNC-02 | The role check runs as the caller, so the function stops answering 403 to everyone. | SaaS Admin: Hardening & Cron > generate drafts. |

Optional secret for file 8: `TENANT_RESET_PASSWORD_URL`. If it is not set, the function uses the same address the Tenant Portal's own "forgot password" uses.

### B. Front end (4 files) — commit and let the existing workflow deploy the portal

| File | Finding | What changed | Screen to re-test |
|---|---|---|---|
| `src/hooks/useRealTimeSystemMetrics.ts` | FUNC-06 | No generated numbers any more. Values come only from stored rows of `system_health_metrics` and `resource_utilization`; a metric with no stored row is "no data". | Overview > System Resources card |
| `src/components/super-admin/SystemResourcesPanel.tsx` | FUNC-06, ENG-04 | Shows "No data" for a missing metric; the overall figure averages only real values; labels moved to i18n keys. | Overview > System Resources card |
| `src/hooks/useBillingAnalytics.ts` | FUNC-06 | MRR is computed from each active subscription's stored amount over its paid period. The fixed 100-per-subscription placeholder is gone. | Billing Management > analytics |
| `src/i18n/locales/en/admin.json` | ENG-04 | New `systemResources` keys (English; Hindi and Marathi fall back to English until translated through your review). | — |

One thing to know: the 34 rows now in `system_health_metrics` were written by the portal's own "generate monitoring data" button (random values, last written 2026-11-26). The card will show those stored rows until a real collector writes to the table. The generator itself is untouched in this batch.

### C. Database migrations (7 files, reviewable SQL) — run one block at a time, in this order

| Order | File in `supabase/migrations/` | Finding | Risk | Re-test |
|---|---|---|---|---|
| 1 | `20261129220300_sec_invitations_and_bootstrap_flag.sql` | SEC-04, SEC-20 | Low | Invitation link; login page |
| 2 | `20261129220200_sec_email_pattern_policies.sql` | SEC-06, SEC-37 | Low | Billing Management tabs |
| 3 | `20261129220100_sec_admin_users_role_structure.sql` | SEC-17 (part 1) | Low | Admin Users screen |
| 4 | `20261129220700_sec_tenant_delete_guard_and_lead_reassign.sql` | DATA-03, SEC-16, SEC-09 (part) | Low | Tenant Management; Lead reassign |
| 5 | `20261129220500_sec_rls_unprotected_tables.sql` | SEC-14 | Low to medium | Farmer App: generate one schedule |
| 6 | `20261129220400_sec_storage_tenant_assets.sql` | SEC-05 | Medium | Tenant Portal logo upload; SaaS Admin onboarding branding |
| 7 | `20261129220600_sec_ip_tables_no_public_key_read.sql` | SEC-11, SEC-15 | Highest care: one statement, test the Farmer App, next statement | Farmer App chat, schedule, alerts, weather; SaaS Admin rule consoles |

Every file states what it can affect and carries its own verification query and rollback.

## 2. How this was checked

- The four front-end files pass the project's TypeScript check (`tsc --noEmit -p tsconfig.app.json`, no error in the changed files).
- The ten edge-function files parse with zero syntax errors. A full Deno type check could not be run here because the Deno module hosts are not reachable from this environment, so their first real test is the deployment itself. That is one more reason to deploy them one at a time.
- Every policy, column and function name used in the SQL was read from the live catalog on 2026-11-29. The SQL was not executed.
- Callers were checked in all three repositories before each guard was added.

## 3. What is deliberately not in this batch

- The new roles model (owner, operator, content, finance, viewer) and the portal-wide role guard: needs your approval of the model first.
- Multi-factor authentication for admins, security headers, the unsandboxed e-mail preview, dependency updates.
- The platform change ledger (who changed which rule, prompt, plan, tenant).
- Guards on the remaining open database functions (`start_onboarding_workflow`, `advance_onboarding_step`, `seed_tenant_farmer_plan_features`, `log_security_event`): their full live bodies must be reproduced exactly, one by one.
- The tenant-invitation role allow-list and the check ordering in `user-invitations`.
- The other placeholder screens: Overview totals above 1,000 rows, the monitoring data generator, `api_logs` access for Platform Monitoring.
- Token verification on the five open legacy functions; the Farmer App header-trusting policies.
