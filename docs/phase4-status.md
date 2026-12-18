# MediConnect AI — Phase 4 Status (Doctor Discovery System)

> **Status**: Shared & Backend Foundation Complete (`@infra` #72, #82); OpenStreetMap + Leaflet + Geoapify portal updates in progress.

## Phase 4 Scope & Architecture

Phase 4 introduces the **Doctor Discovery System** in the Patient Portal (`apps/patient`) and clinic coordinate capture in the Doctor Portal (`apps/doctor`), powered by **OpenStreetMap + Leaflet** for interactive mapping and **Geoapify** for server-side geocoding, while strictly enforcing verification boundaries.

---

## Completed Backend Foundation (`@infra` — Board #72 & #82)

### 1. Environment Configuration (`.env.example`)
- Added server-only `GEOAPIFY_API_KEY=your-geoapify-server-api-key` (never exposed to browser bundles).
- Added `NEXT_PUBLIC_MAP_TILE_URL=https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`.
- Added `NEXT_PUBLIC_MAP_ATTRIBUTION=© OpenStreetMap contributors`.
- Removed Google Maps/Places environment variables (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `GOOGLE_PLACES_API_KEY`).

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
- `packages/shared-utils/src/geo.ts` (re-exported from `index.ts`):
  - `calculateDistanceKm(lat1, lon1, lat2, lon2)`
  - `formatDistanceKm(km)`
  - `buildOsmDirectionsUrl({ latitude?, longitude?, address?, clinicName? })` (OpenStreetMap directions/search links; Google Maps URL helper removed)
  - `DirectionsUrlInput`

### 5. Verified Doctor Queries & Doctor Onboarding (`@mediconnect/supabase`)
- `searchVerifiedDoctors(client, filters?)`: Returns `ApiResult<PaginatedResult<Doctor>>` with search, filtering, sorting, and pagination.
- `getVerifiedDoctorById(client, doctorId)`: Returns `ApiResult<Doctor | null>`.
- `createDoctorWithApplication`: Accepts optional `city`, `locality`, `latitude`, and `longitude` so doctors can save clinic coordinates to `public.doctors`.
- **Strict Security & Data Integrity**:
  - Discovery queries strictly filter `verification_status = 'approved'` and `is_accepting_patients = true`.
  - Never select or expose private `doctor_documents` or `doctor_applications.verification_notes`.
- Verified `@mediconnect/shared-types`, `@mediconnect/shared-utils`, and `@mediconnect/supabase` pass `build` and `typecheck`.

---

## Map & Geocoding Architecture (OpenStreetMap + Leaflet + Geoapify)

- **Interactive Mapping (Leaflet + OpenStreetMap)**:
  - `apps/patient` (`DoctorMapView` / `LeafletClinicMap`) and `apps/doctor` (`ClinicLocationPicker`) dynamically load Leaflet client-side (`ssr: false`) using modular tile config (`NEXT_PUBLIC_MAP_TILE_URL` and `NEXT_PUBLIC_MAP_ATTRIBUTION`), with zoom/pan controls, tile-error fallback UI, and mandatory OpenStreetMap/provider attribution.
- **Server-Side Geocoding (Geoapify)**:
  - `GET /api/geocode?q=...` in `apps/patient` and `apps/doctor` uses server-only `process.env.GEOAPIFY_API_KEY`.
  - Returns `{ configured: false, results: [] }` with HTTP 200 when unconfigured, and never invents coordinates.
- **Directions**:
  - All clinic direction links use `buildOsmDirectionsUrl` pointing to `openstreetmap.org`.
