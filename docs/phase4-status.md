# MediConnect AI — Phase 4 Status (Doctor Discovery System)

> **Status**: Backend Foundation Complete (`@infra` #72); Patient Portal UI (`@patient-app`) in progress.

## Phase 4 Scope & Architecture

Phase 4 introduces the **Doctor Discovery System** in the Patient Portal (`apps/patient`), enabling patients to search, filter, sort, view on a map, and inspect verified doctors in real time while strictly enforcing verification boundaries.

---

## Completed Backend Foundation (`@infra` — Board #72)

### 1. Environment Configuration (`.env.example`)
- Added `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your-google-maps-browser-key` (browser key for interactive clinic map markers).
- Added `GOOGLE_PLACES_API_KEY=your-google-places-server-key` (server-only key for clinic lookup; never exposed to browser bundles).

### 2. Database Migration (`packages/supabase/migrations/0008_phase4_doctor_discovery.sql`)
- Extended `public.doctors` with location, availability, and clinic metadata columns:
  - `city`, `locality`, `latitude`, `longitude`, `google_place_id`
  - `clinic_google_rating` (`numeric(2, 1)`, `0..5`), `clinic_google_review_count` (`integer`, `>= 0`)
  - `availability_summary`, `next_available_slot` (`timestamptz`)
- Added search and discovery indexes:
  - `idx_doctors_city` on `doctors(city)`
  - `idx_doctors_locality` on `doctors(locality)`
  - `idx_doctors_specialty` on `doctors(specialty)`
  - `idx_doctors_discovery_active` on `doctors(verification_status, is_accepting_patients)`
- Added `public.doctors` to the `supabase_realtime` publication so approvals, suspensions, deactivations, and profile updates stream live to clients.

### 3. Shared Types (`@mediconnect/shared-types`)
- Extended `Doctor` interface with the Phase 4 discovery fields (`city`, `locality`, `latitude`, `longitude`, `google_place_id`, `clinic_google_rating`, `clinic_google_review_count`, `availability_summary`, `next_available_slot`).
- Exported `DoctorSortOption` (`'relevance' | 'experience_desc' | 'fee_asc' | 'fee_desc' | 'rating_desc' | 'distance_asc'`) and `DoctorDiscoveryFilters`.

### 4. Shared Geo Utilities (`@mediconnect/shared-utils`)
- Added `packages/shared-utils/src/geo.ts` (re-exported from `index.ts`):
  - `calculateDistanceKm(lat1, lon1, lat2, lon2)`
  - `formatDistanceKm(km)`
  - `buildGoogleMapsDirectionsUrl({ address?, clinicName?, latitude?, longitude? })`
  - `DirectionsUrlInput`

### 5. Verified Doctor Queries (`@mediconnect/supabase`)
- Updated `getVerifiedDoctors` and added:
  - `searchVerifiedDoctors(client, filters?)`: Returns `ApiResult<PaginatedResult<Doctor>>` with search, filtering, sorting, and pagination.
  - `getVerifiedDoctorById(client, doctorId)`: Returns `ApiResult<Doctor | null>`.
- **Strict Security & Data Integrity**:
  - Both queries strictly filter `verification_status = 'approved'` and `is_accepting_patients = true`.
  - Never select or expose private `doctor_documents` or `doctor_applications.verification_notes`.
- Verified `@mediconnect/shared-types`, `@mediconnect/shared-utils`, and `@mediconnect/supabase` pass `build` and `typecheck`.

---

## Patient Portal Implementation (`apps/patient` — In Progress)

Targeted deliverables in `apps/patient` (tracked via `@patient-app` #70):
- `apps/patient/src/app/api/places/clinic/route.ts`: Server-side clinic lookup via `GOOGLE_PLACES_API_KEY`; returns `{ configured: false, place: null }` when unconfigured and never invents ratings/reviews.
- `apps/patient/src/components/DoctorMapView.tsx`: Interactive Google Maps clinic markers when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is configured, or clean location/distance cards with `buildGoogleMapsDirectionsUrl` links when unconfigured.
- `apps/patient/src/app/doctors/page.tsx`: Searchable, filterable, paginated Doctor Directory with List/Map toggle, "Use My Location" distance sorting, and Supabase Realtime subscription on `public.doctors`.
- `apps/patient/src/app/doctors/[id]/page.tsx`: Verified Doctor Profile page with clinic info, Google-attributed clinic rating (only when available), appointment slot preview, **Book Appointment** CTA (`?bookDoctor=` integration with `/dashboard`), and directions link.
- Navigation links to `/doctors` in `apps/patient/src/app/page.tsx` and `apps/patient/src/app/dashboard/page.tsx`.
