# MediConnect AI — Isolated Staging Setup Guide

> **Safety Rule**: Never run synthetic seed scripts or E2E test mutations against the production Supabase project (`wdxfnbiepfpogdyuuibt`). Both `scripts/seed-staging.mjs` and `scripts/e2e-staging-test.mjs` hard-block that project reference.

---

## 1. Create an Isolated Staging Supabase Project
1. In **Supabase Dashboard**, create a new project (e.g., `mediconnect-ai-staging`).
2. Copy its **Project URL**, **Publishable/Anon Key**, and **Service Role Key** (for local/CI seeding only — never expose in frontend code).

## 2. Apply Migrations in Order (`0001` → `0010`)
Run each file in the **staging** project's SQL Editor in order:
1. `0001_initial_schema.sql`
2. `0002_rls_policies.sql`
3. `0003_super_admin_enum.sql` *(run separately so PostgreSQL commits the enum value)*
4. `0004_super_admin_rbac.sql`
5. `0005_fix_rls_recursion.sql`
6. `0006_phase3_doctor_verification_enums.sql` *(run separately)*
7. `0007_phase3_doctor_verification_schema.sql`
8. `0008_phase4_doctor_discovery.sql`
9. `0009_security_hardening.sql`
10. `0010_security_followup.sql`

### Migration `0009` & `0010` Compatibility Check
- `0009_security_hardening.sql` creates `public.public_verified_doctors`, removes hardcoded emails, hardens `doctor-documents`, enforces credential re-verification, secures `audit_logs`, and installs `enforce_appointment_update_rules()`.
- `0010_security_followup.sql` is fully compatible and safe to run directly after `0009`: it revokes default `PUBLIC` privileges on `public_verified_doctors` (keeping `SELECT` for `anon, authenticated`) and updates `enforce_appointment_update_rules()` so patients cannot edit `completed` or `cancelled` appointments.

## 3. Configure Staging Environment Variables
1. Copy `.env.staging.example` to `.env.staging.local` (git-ignored).
2. Fill in your **staging** Supabase URL, anon key, service-role key (script-only), `AUTHORIZED_ADMIN_EMAIL=admin.staging@mediconnect.invalid`, and a random `STAGING_TEST_PASSWORD` (12+ chars).
3. *(Optional, for distributed `/api/geocode` rate limiting)* Create a free Upstash Redis database and add:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
   *(Never invent credentials — leave blank to use per-instance in-memory fallback locally.)*

## 4. Seed Synthetic Accounts & Run E2E Security Tests
```bash
# Seed 5 synthetic accounts (no real personal or medical data)
ALLOW_STAGING_SEED=true \
STAGING_SUPABASE_URL=https://<staging-ref>.supabase.co \
STAGING_SUPABASE_SERVICE_ROLE_KEY=<staging-service-role-key> \
STAGING_TEST_PASSWORD=<random-12+-char-password> \
node scripts/seed-staging.mjs

# Run full authenticated RLS, appointment, and RBAC test suite
ALLOW_STAGING_E2E=true \
STAGING_SUPABASE_URL=https://<staging-ref>.supabase.co \
STAGING_SUPABASE_ANON_KEY=<staging-anon-key> \
STAGING_TEST_PASSWORD=<random-12+-char-password> \
node scripts/e2e-staging-test.mjs
```

## 5. GitHub vs Live Vercel Deployment Drift
Latest GitHub `main` commit: **`1c4289f`**.

| Vercel Project | Latest Deployment Age | Missing Changes Compared to `main` (`1c4289f`) |
|---|---|---|
| `mediconnect-patient` | ~15h ago (`4498582`) | `e00e07c`, `9be5845`, `09a87d0`, `d517f25`, `a80f346`, `9947305`, `75a3713`, `1c4289f` (Patient middleware, password reset, Phase 3/4 discovery, OSM/Leaflet, security headers, distributed rate limiter) |
| `mediconnect-doctor` | ~15h ago (`4498582`) | `9be5845`, `d517f25`, `9947305`, `75a3713`, `1c4289f` (Doctor middleware, password reset, 4-step registration, OSM/Leaflet `ClinicLocationPicker`, security headers, distributed rate limiter) |
| `mediconnect-admin` | ~14h ago (`e00e07c`) | `9be5845`, `d517f25`, `75a3713`, `1c4289f` (Password reset, Phase 3 Verification Centre, fail-closed middleware, security headers, removed demo breakdown) |
