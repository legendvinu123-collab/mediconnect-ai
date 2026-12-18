-- =============================================================================
-- MediConnect AI — 0008_phase4_doctor_discovery.sql
-- Phase 4 Doctor Discovery columns, search indexes, and Realtime publication
-- =============================================================================

alter table public.doctors
  add column if not exists city text,
  add column if not exists locality text,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists google_place_id text,
  add column if not exists clinic_google_rating numeric(2, 1) check (clinic_google_rating is null or (clinic_google_rating >= 0 and clinic_google_rating <= 5)),
  add column if not exists clinic_google_review_count integer check (clinic_google_review_count is null or clinic_google_review_count >= 0),
  add column if not exists availability_summary text,
  add column if not exists next_available_slot timestamptz;

create index if not exists idx_doctors_city
  on public.doctors(city);
create index if not exists idx_doctors_locality
  on public.doctors(locality);
create index if not exists idx_doctors_specialty
  on public.doctors(specialty);
create index if not exists idx_doctors_discovery_active
  on public.doctors(verification_status, is_accepting_patients);

do $$
begin
  alter publication supabase_realtime add table public.doctors;
exception
  when duplicate_object then null;
  when undefined_object then null;
end
$$;
