# MediConnect AI — Environment Variables

## Overview

MediConnect AI separates **public client-safe** variables (`NEXT_PUBLIC_*`) from **server-only** secrets. All environment variables are documented in [`.env.example`](../.env.example), which contains placeholder values only.

## Variable Reference

| Variable | Scope | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Browser & Server) | Yes (for live backend) | — | Your Supabase project URL (e.g., `https://<ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Browser & Server) | Yes (for live backend) | — | Supabase anonymous/public key used with Row Level Security. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only** | Optional (admin scripts only) | — | Bypasses RLS. **Never** expose in browser code or prefix with `NEXT_PUBLIC_`. |
| `AUTHORIZED_ADMIN_EMAIL` | **Server-Only** | Optional (Admin Portal RBAC) | — | Server-side authorized Super Admin email check. **Never** prefix with `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_PATIENT_URL` | Public | Optional | `http://localhost:3100` | Base URL for the Patient Portal. |
| `NEXT_PUBLIC_DOCTOR_URL` | Public | Optional | `http://localhost:3101` | Base URL for the Doctor Portal. |
| `NEXT_PUBLIC_ADMIN_URL` | Public | Optional | `http://localhost:3102` | Base URL for the Admin Portal. |
| `GEOAPIFY_API_KEY` | **Server-Only** | Optional (Geocoding) | — | Server-only Geoapify Geocoding API key used by `/api/geocode` in `apps/patient` and `apps/doctor`. **Never** prefix with `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_MAP_TILE_URL` | Public (Browser) | Optional | `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` | Modular OpenStreetMap-compatible tile URL template for Leaflet maps. |
| `NEXT_PUBLIC_MAP_ATTRIBUTION` | Public (Browser) | Optional | `© OpenStreetMap contributors` | Map tile attribution string displayed in Leaflet map controls. |

## Security Rules

1. **Never Expose Server-Only Keys**:
   - Do not import or reference `SUPABASE_SERVICE_ROLE_KEY`, `AUTHORIZED_ADMIN_EMAIL`, or `GEOAPIFY_API_KEY` in any React Client Component (`'use client'`), `packages/shared-ui`, or browser bundle.
   - Never rename server-only keys with a `NEXT_PUBLIC_` prefix.
   - Rely on `NEXT_PUBLIC_SUPABASE_ANON_KEY` + PostgreSQL RLS for all user-facing portal operations.
2. **Never Commit Real Secrets**:
   - `.gitignore` excludes `.env`, `.env.local`, and `.env.*.local`.
   - `.env.example` must only contain placeholder strings.

## OpenStreetMap, Leaflet & Geoapify Attribution

- **OpenStreetMap & Tile Provider Attribution**: Interactive Leaflet maps must always render visible attribution (`NEXT_PUBLIC_MAP_ATTRIBUTION`, defaulting to `© OpenStreetMap contributors`) as required by OpenStreetMap and compatible tile providers.
- **No Invented Coordinates or Ratings**: When `GEOAPIFY_API_KEY` is missing or left as a placeholder, `/api/geocode` returns `{ configured: false, results: [] }` with HTTP 200 rather than fabricating coordinates. Clinic ratings are only displayed when real data exists and are never invented.

## Graceful Unconfigured Behavior

`@mediconnect/shared-utils` provides `isSupabaseConfigured()` and `getPublicSupabaseConfig()`, which detect missing values as well as placeholder patterns (`your-project-ref`, `your-supabase-anon-key`, `placeholder`, `example.supabase.co`, `changeme`).

When Supabase is not configured:
- Portals do **not** crash or throw unhandled runtime errors.
- Auth forms display a clear notice explaining that Supabase environment variables are not configured.
- Dashboards display clearly labeled **Demonstration Data** (`DemoBanner` and `Demo` badges) and never fake authenticated sessions.

When Geoapify is not configured:
- `/api/geocode` returns `{ configured: false, results: [] }` cleanly without failing.
- Leaflet maps still render using `NEXT_PUBLIC_MAP_TILE_URL` (defaulting to OpenStreetMap tiles) and `buildOsmDirectionsUrl` links, and doctors can still pin coordinates directly on the map or enter them manually.
