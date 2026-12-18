-- =============================================================================
-- MediConnect AI — 0007_phase3_doctor_verification_schema.sql
-- Phase 3 Doctor Verification columns, history table, triggers, and RLS updates
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend public.doctors with Phase 3 credential & clinic columns
-- -----------------------------------------------------------------------------
alter table public.doctors
  add column if not exists date_of_birth date,
  add column if not exists medical_degree text,
  add column if not exists university text,
  add column if not exists graduation_year integer check (graduation_year is null or (graduation_year >= 1950 and graduation_year <= 2100)),
  add column if not exists council_name text,
  add column if not exists council_registration_details text,
  add column if not exists clinic_address text;

-- -----------------------------------------------------------------------------
-- 2. Extend public.doctor_applications with Phase 3 credential & review columns
-- -----------------------------------------------------------------------------
alter table public.doctor_applications
  add column if not exists date_of_birth date,
  add column if not exists medical_degree text,
  add column if not exists university text,
  add column if not exists graduation_year integer check (graduation_year is null or (graduation_year >= 1950 and graduation_year <= 2100)),
  add column if not exists council_name text,
  add column if not exists council_registration_details text,
  add column if not exists clinic_address text,
  add column if not exists consultation_fee numeric(10, 2) check (consultation_fee is null or consultation_fee >= 0),
  add column if not exists bio text,
  add column if not exists official_registry_verified boolean not null default false,
  add column if not exists registry_reference text,
  add column if not exists verification_notes text,
  add column if not exists rejection_reason text,
  add column if not exists requested_documents_note text;

-- -----------------------------------------------------------------------------
-- 3. Create public.doctor_application_history table & RLS
-- -----------------------------------------------------------------------------
create table if not exists public.doctor_application_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.doctor_applications(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  previous_status public.doctor_verification_status,
  new_status public.doctor_verification_status not null,
  reason text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_doctor_app_history_application_id
  on public.doctor_application_history(application_id);
create index if not exists idx_doctor_app_history_doctor_id
  on public.doctor_application_history(doctor_id);
create index if not exists idx_doctor_app_history_created_at
  on public.doctor_application_history(created_at desc);

alter table public.doctor_application_history enable row level security;

drop policy if exists "Doctors can view own application history" on public.doctor_application_history;
create policy "Doctors can view own application history"
  on public.doctor_application_history for select
  using (
    exists (
      select 1 from public.doctor_applications da
      where da.id = doctor_application_history.application_id
        and da.profile_id = auth.uid()
    )
  );

drop policy if exists "Admins can view all application history" on public.doctor_application_history;
create policy "Admins can view all application history"
  on public.doctor_application_history for select
  using (public.is_admin());

drop policy if exists "Admins can insert application history" on public.doctor_application_history;
create policy "Admins can insert application history"
  on public.doctor_application_history for insert
  with check (public.is_admin());

drop policy if exists "Doctors can record own draft or submission history" on public.doctor_application_history;
create policy "Doctors can record own draft or submission history"
  on public.doctor_application_history for insert
  with check (
    actor_id = auth.uid()
    and new_status::text in ('draft', 'pending')
    and exists (
      select 1 from public.doctor_applications da
      where da.id = doctor_application_history.application_id
        and da.profile_id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- 4. BEFORE UPDATE triggers to prevent non-admin verification tampering
-- -----------------------------------------------------------------------------
create or replace function public.prevent_doctor_verification_tampering()
returns trigger
language plpgsql
as $$
begin
  if not public.is_admin()
     and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    if new.verified_at is distinct from old.verified_at
       or new.verified_by is distinct from old.verified_by then
      raise exception 'Only authorized administrators can modify doctor verification metadata.';
    end if;

    if new.verification_status is distinct from old.verification_status then
      -- Doctors may only submit a draft or resubmit after additional_info_required
      if not (
        old.verification_status::text in ('draft', 'additional_info_required')
        and new.verification_status::text = 'pending'
      ) then
        raise exception 'Only authorized administrators can set doctor verification status to %.', new.verification_status;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_doctor_verification_tampering on public.doctors;
create trigger trg_prevent_doctor_verification_tampering
  before update on public.doctors
  for each row execute function public.prevent_doctor_verification_tampering();

create or replace function public.prevent_application_review_tampering()
returns trigger
language plpgsql
as $$
begin
  if not public.is_admin()
     and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    if new.reviewed_by is distinct from old.reviewed_by
       or new.reviewed_at is distinct from old.reviewed_at
       or new.official_registry_verified is distinct from old.official_registry_verified
       or new.registry_reference is distinct from old.registry_reference then
      raise exception 'Only authorized administrators can modify application review metadata.';
    end if;

    if new.status is distinct from old.status then
      if new.status::text in ('approved', 'rejected', 'under_review', 'suspended') then
        raise exception 'Only authorized administrators can set application status to %.', new.status;
      end if;
      if not (
        old.status::text in ('draft', 'additional_info_required')
        and new.status::text = 'pending'
      ) then
        raise exception 'Invalid application status transition from % to %.', old.status, new.status;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_application_review_tampering on public.doctor_applications;
create trigger trg_prevent_application_review_tampering
  before update on public.doctor_applications
  for each row execute function public.prevent_application_review_tampering();

-- -----------------------------------------------------------------------------
-- 5. Update RLS policies for draft/resubmit & verified-only public doctor visibility
-- -----------------------------------------------------------------------------
drop policy if exists "Anyone authenticated or public can view approved doctors" on public.doctors;
drop policy if exists "Public can view approved doctors" on public.doctors;
create policy "Public can view approved doctors"
  on public.doctors for select
  using (
    verification_status = 'approved'
    and is_accepting_patients = true
  );

drop policy if exists "Doctors can insert own pending record" on public.doctors;
create policy "Doctors can insert own pending record"
  on public.doctors for insert
  with check (
    profile_id = auth.uid()
    and verification_status::text in ('draft', 'pending')
    and is_accepting_patients = false
    and verified_at is null
    and verified_by is null
  );

drop policy if exists "Applicants can submit pending application" on public.doctor_applications;
create policy "Applicants can submit pending application"
  on public.doctor_applications for insert
  with check (
    profile_id = auth.uid()
    and status::text in ('draft', 'pending')
    and reviewed_by is null
    and reviewed_at is null
    and official_registry_verified = false
  );

drop policy if exists "Applicants can update own draft or additional_info_required application" on public.doctor_applications;
create policy "Applicants can update own draft or additional_info_required application"
  on public.doctor_applications for update
  using (
    profile_id = auth.uid()
    and status::text in ('draft', 'additional_info_required')
  )
  with check (
    profile_id = auth.uid()
    and status::text in ('draft', 'pending')
    and reviewed_by is null
    and reviewed_at is null
    and official_registry_verified = false
  );
