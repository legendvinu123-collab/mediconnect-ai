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
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Public (Browser) | Optional (Phase 4 Map View) | — | Browser Google Maps JavaScript API key for interactive clinic markers. Restrict by HTTP referrer in Google Cloud Console. |
| `GOOGLE_PLACES_API_KEY` | **Server-Only** | Optional (Phase 4 Clinic Lookup) | — | Server-only Google Places API key used by `apps/patient/src/app/api/places/clinic/route.ts` to fetch verified clinic coordinates and clinic ratings. **Never** prefix with `NEXT_PUBLIC_`. |

## Security Rules

1. **Never Expose Server-Only Keys**:
   - Do not import or reference `SUPABASE_SERVICE_ROLE_KEY`, `AUTHORIZED_ADMIN_EMAIL`, or `GOOGLE_PLACES_API_KEY` in any React Client Component (`'use client'`), `packages/shared-ui`, or browser bundle.
   - Never rename server-only keys with a `NEXT_PUBLIC_` prefix.
   - Rely on `NEXT_PUBLIC_SUPABASE_ANON_KEY` + PostgreSQL RLS for all user-facing portal operations.
2. **Never Commit Real Secrets**:
   - `.gitignore` excludes `.env`, `.env.local`, and `.env.*.local`.
   - `.env.example` must only contain placeholder strings.
3. **Restrict Browser Keys**:
   - When configuring `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, apply HTTP referrer restrictions in Google Cloud Console to your allowed origins only.

## Google Places API Attribution & Clinic Rating Integrity

- **Google Places Attribution**: Clinic ratings, review counts, and place metadata returned via `GOOGLE_PLACES_API_KEY` are **clinic-level** Google Places data (not individual doctor ratings) and must be displayed with clear **Google** attribution.
- **Never Invent Ratings or Reviews**: When `GOOGLE_PLACES_API_KEY` is unconfigured or a clinic has no matching `google_place_id` / Google Places result, `GET /api/places/clinic` returns `{ configured: false, place: null }` (or `place: null`), and the UI omits ratings rather than fabricating or falling back to placeholder star ratings.

## Graceful Unconfigured Behavior

`@mediconnect/shared-utils` provides `isSupabaseConfigured()` and `getPublicSupabaseConfig()`, which detect missing values as well as placeholder patterns (`your-project-ref`, `your-supabase-anon-key`, `placeholder`, `example.supabase.co`, `changeme`).

When Supabase is not configured:
- Portals do **not** crash or throw unhandled runtime errors.
- Auth forms display a clear notice explaining that Supabase environment variables are not configured.
- Dashboards display clearly labeled **Demonstration Data** (`DemoBanner` and `Demo` badges) and never fake authenticated sessions.

When Google Maps / Places keys are not configured:
- `DoctorMapView` renders a clean integration-ready clinic location and distance view with **Get Directions** links (`buildGoogleMapsDirectionsUrl`) instead of crashing.
- Clinic Google ratings are omitted rather than mocked.
