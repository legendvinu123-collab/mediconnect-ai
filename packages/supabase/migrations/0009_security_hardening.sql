-- =============================================================================
-- MediConnect AI — 0009_security_hardening.sql
-- Comprehensive security hardening addressing RLS, PII exposure, appointment
-- integrity, document storage enforcement, re-verification on credential edits,
-- audit log immutability, and removing hardcoded Super Admin emails.
--
-- IMPORTANT: Do NOT run automatically against production. Review carefully and
-- apply manually via Supabase Dashboard SQL Editor or controlled migration CI.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Remove hardcoded Super Admin email from migrations
--    Super Admin must be provisioned manually via service_role / SQL Editor
--    (see docs/admin-provisioning.md).
-- -----------------------------------------------------------------------------
create or replace function public.authorized_super_admin_email()
returns text
language sql
immutable
as $$
  select null::text;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role::text = 'super_admin'
  );
$$;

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
  -- Never grant 'admin' or 'super_admin' from client signup metadata or email.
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

-- -----------------------------------------------------------------------------
-- 2. Restrict doctor access to patients (approved doctors & active appointments)
-- -----------------------------------------------------------------------------
create or replace function public.doctor_has_appointment_with_patient(p_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.appointments a
    join public.doctors d on d.id = a.doctor_id
    where a.patient_id = p_patient_id
      and d.profile_id = auth.uid()
      and d.verification_status = 'approved'
      and a.status::text in ('scheduled', 'confirmed', 'completed')
  );
$$;

create or replace function public.doctor_has_appointment_with_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.patients pt
    join public.appointments a on a.patient_id = pt.id
    join public.doctors d on d.id = a.doctor_id
    where pt.profile_id = p_profile_id
      and d.profile_id = auth.uid()
      and d.verification_status = 'approved'
      and a.status::text in ('scheduled', 'confirmed', 'completed')
  );
$$;

-- -----------------------------------------------------------------------------
-- 3. Restrict bookings strictly to approved & accepting doctors
-- -----------------------------------------------------------------------------
drop policy if exists "Patients can create own appointments" on public.appointments;
drop policy if exists "Patients can create own appointments with approved doctors" on public.appointments;
create policy "Patients can create own appointments with approved doctors"
  on public.appointments for insert
  with check (
    patient_id = public.current_patient_id()
    and status = 'scheduled'
    and exists (
      select 1
      from public.doctors d
      where d.id = appointments.doctor_id
        and d.verification_status = 'approved'
        and d.is_accepting_patients = true
    )
  );

-- -----------------------------------------------------------------------------
-- 4. Prevent patients & doctors from modifying protected appointment fields
-- -----------------------------------------------------------------------------
create or replace function public.enforce_appointment_update_rules()
returns trigger
language plpgsql
as $$
declare
  is_patient_owner boolean;
  is_doctor_owner boolean;
begin
  if public.is_admin()
     or coalesce(auth.role(), '') = 'service_role'
     or current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;

  if new.patient_id is distinct from old.patient_id
     or new.doctor_id is distinct from old.doctor_id then
    raise exception 'Appointment participants cannot be modified.';
  end if;

  is_patient_owner := (old.patient_id = public.current_patient_id());
  is_doctor_owner := (old.doctor_id = public.current_doctor_id());

  if is_patient_owner and not is_doctor_owner then
    if new.notes is distinct from old.notes then
      raise exception 'Patients cannot modify clinical appointment notes.';
    end if;
    if new.duration_minutes is distinct from old.duration_minutes then
      raise exception 'Patients cannot modify appointment duration.';
    end if;
    if new.status is distinct from old.status and new.status::text <> 'cancelled' then
      raise exception 'Patients may only cancel their own appointments.';
    end if;
  elsif is_doctor_owner then
    if new.reason is distinct from old.reason then
      raise exception 'Doctors cannot alter the patient booking reason.';
    end if;
  else
    raise exception 'Not authorized to update this appointment.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_appointment_update_rules on public.appointments;
create trigger trg_enforce_appointment_update_rules
  before update on public.appointments
  for each row execute function public.enforce_appointment_update_rules();

drop policy if exists "Patients can update own appointments" on public.appointments;
create policy "Patients can update own appointments"
  on public.appointments for update
  using (patient_id = public.current_patient_id())
  with check (patient_id = public.current_patient_id());

drop policy if exists "Doctors can update own appointments" on public.appointments;
drop policy if exists "Doctors can update assigned appointments" on public.appointments;
create policy "Doctors can update own appointments"
  on public.appointments for update
  using (doctor_id = public.current_doctor_id())
  with check (doctor_id = public.current_doctor_id());

-- -----------------------------------------------------------------------------
-- 5. Safe public doctor discovery view (hides email, phone, DOB, license #,
--    council_registration_details, verified_by, and internal notes)
-- -----------------------------------------------------------------------------
create or replace view public.public_verified_doctors
with (security_invoker = false)
as
select
  d.id,
  d.profile_id,
  p.full_name,
  p.avatar_url,
  d.specialty,
  d.years_experience,
  d.medical_degree,
  d.university,
  d.graduation_year,
  d.council_name,
  d.clinic_name,
  d.clinic_address,
  d.city,
  d.locality,
  d.latitude,
  d.longitude,
  d.availability_summary,
  d.next_available_slot,
  d.bio,
  d.consultation_fee,
  d.verification_status,
  d.is_accepting_patients,
  d.verified_at,
  d.created_at,
  d.updated_at
from public.doctors d
join public.profiles p on p.id = d.profile_id
where d.verification_status = 'approved'
  and d.is_accepting_patients = true;

grant select on public.public_verified_doctors to anon, authenticated;

-- Remove broad public SELECT policies that expose raw PII/credential columns
drop policy if exists "Public can view approved doctors" on public.doctors;
drop policy if exists "Anyone authenticated or public can view approved doctors" on public.doctors;
drop policy if exists "Users can view approved doctor profiles" on public.profiles;

-- -----------------------------------------------------------------------------
-- 6. Require re-verification when an approved doctor edits verified credentials
-- -----------------------------------------------------------------------------
create or replace function public.prevent_doctor_verification_tampering()
returns trigger
language plpgsql
as $$
declare
  credential_changed boolean;
begin
  if not public.is_admin()
     and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    if new.verified_at is distinct from old.verified_at
       or new.verified_by is distinct from old.verified_by then
      raise exception 'Only authorized administrators can modify doctor verification metadata.';
    end if;

    credential_changed := (
      new.specialty is distinct from old.specialty
      or new.license_number is distinct from old.license_number
      or new.medical_degree is distinct from old.medical_degree
      or new.university is distinct from old.university
      or new.graduation_year is distinct from old.graduation_year
      or new.council_name is distinct from old.council_name
      or new.council_registration_details is distinct from old.council_registration_details
      or new.date_of_birth is distinct from old.date_of_birth
    );

    if old.verification_status::text = 'approved' and credential_changed then
      -- Force re-verification before the doctor is visible or bookable again
      new.verification_status := 'pending';
      new.is_accepting_patients := false;
      new.verified_at := null;
      new.verified_by := null;
      return new;
    end if;

    if new.verification_status is distinct from old.verification_status then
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

-- -----------------------------------------------------------------------------
-- 7. Harden doctor-documents storage bucket & database ownership checks
-- -----------------------------------------------------------------------------
update storage.buckets
set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
where id = 'doctor-documents';

alter table public.doctor_documents
  drop constraint if exists chk_doctor_documents_size,
  drop constraint if exists chk_doctor_documents_mime;

alter table public.doctor_documents
  add constraint chk_doctor_documents_size
    check (file_size_bytes is null or (file_size_bytes > 0 and file_size_bytes <= 10485760)),
  add constraint chk_doctor_documents_mime
    check (mime_type is null or mime_type in ('application/pdf', 'image/png', 'image/jpeg', 'image/webp'));

drop policy if exists "Applicants can upload own unverified documents" on public.doctor_documents;
create policy "Applicants can upload own unverified documents"
  on public.doctor_documents for insert
  with check (
    profile_id = auth.uid()
    and verified = false
    and storage_path like auth.uid()::text || '/%'
    and exists (
      select 1 from public.doctors d
      where d.id = doctor_documents.doctor_id
        and d.profile_id = auth.uid()
    )
    and (
      application_id is null
      or exists (
        select 1 from public.doctor_applications da
        where da.id = doctor_documents.application_id
          and da.profile_id = auth.uid()
      )
    )
  );

drop policy if exists "Applicants can delete own doctor documents" on storage.objects;
create policy "Applicants can delete own doctor documents"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'doctor-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not exists (
      select 1
      from public.doctor_documents dd
      where dd.storage_path = storage.objects.name
        and dd.verified = true
    )
  );

-- -----------------------------------------------------------------------------
-- 8. Secure audit logs (admin/server insert only, strictly append-only)
-- -----------------------------------------------------------------------------
drop policy if exists "Authenticated users can insert own audit logs" on public.audit_logs;
create policy "Only admins can insert audit logs"
  on public.audit_logs for insert
  with check (public.is_admin());

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Audit logs are immutable and cannot be updated or deleted.';
end;
$$;

drop trigger if exists trg_prevent_audit_log_mutation on public.audit_logs;
create trigger trg_prevent_audit_log_mutation
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_log_mutation();
