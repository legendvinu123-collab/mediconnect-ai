# MediConnect AI — Environment Variables

## Overview

MediConnect AI separates **public client-safe** variables (`NEXT_PUBLIC_*`) from **server-only** secrets. All environment variables are documented in [`.env.example`](../.env.example), which contains placeholder values only.

## Variable Reference

| Variable | Scope | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Browser & Server) | Yes (for live backend) | — | Your Supabase project URL (e.g., `https://<ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Browser & Server) | Yes (for live backend) | — | Supabase anonymous/public key used with Row Level Security. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only** | Optional (admin scripts only) | — | Bypasses RLS. **Never** expose in browser code or prefix with `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_PATIENT_URL` | Public | Optional | `http://localhost:3100` | Base URL for the Patient Portal. |
| `NEXT_PUBLIC_DOCTOR_URL` | Public | Optional | `http://localhost:3101` | Base URL for the Doctor Portal. |
| `NEXT_PUBLIC_ADMIN_URL` | Public | Optional | `http://localhost:3102` | Base URL for the Admin Portal. |

## Security Rules

1. **Never Expose `SUPABASE_SERVICE_ROLE_KEY`**:
   - Do not import or reference `SUPABASE_SERVICE_ROLE_KEY` in any React Client Component (`'use client'`), `packages/shared-ui`, or browser bundle.
   - Never rename it to `NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY`.
   - Rely on `NEXT_PUBLIC_SUPABASE_ANON_KEY` + PostgreSQL RLS (`0002_rls_policies.sql`) for all user-facing portal operations.
2. **Never Commit Real Secrets**:
   - `.gitignore` excludes `.env`, `.env.local`, and `.env.*.local`.
   - `.env.example` must only contain placeholder strings.

## Graceful Unconfigured Behavior

`@mediconnect/shared-utils` provides `isSupabaseConfigured()` and `getPublicSupabaseConfig()`, which detect missing values as well as placeholder patterns (`your-project-ref`, `your-supabase-anon-key`, `placeholder`, `example.supabase.co`, `changeme`).

When Supabase is not configured:
- Portals do **not** crash or throw unhandled runtime errors.
- Auth forms display a clear notice explaining that Supabase environment variables are not configured.
- Dashboards display clearly labeled **Demonstration Data** (`DemoBanner` and `Demo` badges) and never fake authenticated sessions.
