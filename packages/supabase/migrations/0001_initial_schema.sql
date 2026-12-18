-- =============================================================================
-- MediConnect AI — 0001_initial_schema.sql
-- Core schema, enums, tables, foreign keys, indexes, and updated_at triggers
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('patient', 'doctor', 'admin');
  end if;

  if not exists (select 1 from pg_type where typname = 'doctor_verification_status') then
    create type public.doctor_verification_status as enum (
      'pending',
      'under_review',
      'approved',
      'rejected'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'appointment_status') then
    create type public.appointment_status as enum (
      'scheduled',
      'confirmed',
      'completed',
      'cancelled'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'notification_type') then
    create type public.notification_type as enum (
      'appointment',
      'verification',
      'system',
      'message'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'doctor_document_type') then
    create type public.doctor_document_type as enum (
      'medical_license',
      'board_certification',
      'government_id',
      'other'
    );
  end if;
end
$$;

-- -----------------------------------------------------------------------------
-- Shared updated_at Trigger Function
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role public.user_role not null default 'patient',
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_email on public.profiles(email);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Automatically provision a profile on auth.users insert.
-- Never trusts 'admin' role from client signup metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  assigned_role public.user_role;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'patient');
  if requested_role = 'doctor' then
    assigned_role := 'doctor';
  else
    assigned_role := 'patient';
  end if;

  insert into public.profiles (id, email, full_name, role, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'MediConnect User'),
    assigned_role,
    nullif(trim(new.raw_user_meta_data->>'phone'), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. patients
-- -----------------------------------------------------------------------------
create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  date_of_birth date,
  gender text,
  blood_group text,
  emergency_contact_name text,
  emergency_contact_phone text,
  medical_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_patients_profile_id on public.patients(profile_id);

drop trigger if exists trg_patients_updated_at on public.patients;
create trigger trg_patients_updated_at
  before update on public.patients
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 3. doctors
-- -----------------------------------------------------------------------------
create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  specialty text not null,
  license_number text not null,
  years_experience integer not null default 0 check (years_experience >= 0),
  clinic_name text,
  bio text,
  consultation_fee numeric(10, 2) check (consultation_fee is null or consultation_fee >= 0),
  verification_status public.doctor_verification_status not null default 'pending',
  is_accepting_patients boolean not null default false,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_doctors_profile_id on public.doctors(profile_id);
create index if not exists idx_doctors_verification_status on public.doctors(verification_status);
create index if not exists idx_doctors_specialty on public.doctors(specialty);

drop trigger if exists trg_doctors_updated_at on public.doctors;
create trigger trg_doctors_updated_at
  before update on public.doctors
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 4. doctor_applications
-- -----------------------------------------------------------------------------
create table if not exists public.doctor_applications (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  specialty text not null,
  license_number text not null,
  years_experience integer not null default 0 check (years_experience >= 0),
  clinic_name text not null,
  status public.doctor_verification_status not null default 'pending',
  reviewer_notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_doctor_applications_doctor_id on public.doctor_applications(doctor_id);
create index if not exists idx_doctor_applications_profile_id on public.doctor_applications(profile_id);
create index if not exists idx_doctor_applications_status on public.doctor_applications(status);
create index if not exists idx_doctor_applications_submitted_at on public.doctor_applications(submitted_at desc);

drop trigger if exists trg_doctor_applications_updated_at on public.doctor_applications;
create trigger trg_doctor_applications_updated_at
  before update on public.doctor_applications
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 5. doctor_documents
-- -----------------------------------------------------------------------------
create table if not exists public.doctor_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.doctor_applications(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  document_type public.doctor_document_type not null default 'medical_license',
  file_name text not null,
  storage_path text not null unique,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_doctor_documents_application_id on public.doctor_documents(application_id);
create index if not exists idx_doctor_documents_doctor_id on public.doctor_documents(doctor_id);
create index if not exists idx_doctor_documents_profile_id on public.doctor_documents(profile_id);

drop trigger if exists trg_doctor_documents_updated_at on public.doctor_documents;
create trigger trg_doctor_documents_updated_at
  before update on public.doctor_documents
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 6. appointments
-- -----------------------------------------------------------------------------
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 30 check (duration_minutes > 0 and duration_minutes <= 480),
  status public.appointment_status not null default 'scheduled',
  reason text,
  notes text,
  meeting_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_appointments_patient_id on public.appointments(patient_id);
create index if not exists idx_appointments_doctor_id on public.appointments(doctor_id);
create index if not exists idx_appointments_scheduled_at on public.appointments(scheduled_at);
create index if not exists idx_appointments_status on public.appointments(status);

drop trigger if exists trg_appointments_updated_at on public.appointments;
create trigger trg_appointments_updated_at
  before update on public.appointments
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 7. notifications
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type public.notification_type not null default 'system',
  title text not null,
  message text not null,
  is_read boolean not null default false,
  metadata jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_id on public.notifications(user_id);
create index if not exists idx_notifications_is_read on public.notifications(user_id, is_read);
create index if not exists idx_notifications_created_at on public.notifications(created_at desc);

drop trigger if exists trg_notifications_updated_at on public.notifications;
create trigger trg_notifications_updated_at
  before update on public.notifications
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 8. audit_logs
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role public.user_role,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_actor_id on public.audit_logs(actor_id);
create index if not exists idx_audit_logs_entity on public.audit_logs(entity_type, entity_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);
