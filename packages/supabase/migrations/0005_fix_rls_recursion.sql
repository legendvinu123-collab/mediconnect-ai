-- =============================================================================
-- MediConnect AI — 0005_fix_rls_recursion.sql
-- Fix 42P17 infinite recursion between profiles <-> patients <-> appointments RLS
-- by encapsulating cross-table ownership checks in SECURITY DEFINER helpers.
-- =============================================================================

create or replace function public.current_patient_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.patients where profile_id = auth.uid() limit 1;
$$;

create or replace function public.current_doctor_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.doctors where profile_id = auth.uid() limit 1;
$$;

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
  );
$$;

-- -----------------------------------------------------------------------------
-- 1. Fix profiles policy
-- -----------------------------------------------------------------------------
drop policy if exists "Doctors can view profiles of their appointment patients" on public.profiles;
create policy "Doctors can view profiles of their appointment patients"
  on public.profiles for select
  using (public.doctor_has_appointment_with_profile(profiles.id));

-- -----------------------------------------------------------------------------
-- 2. Fix patients policy
-- -----------------------------------------------------------------------------
drop policy if exists "Doctors can view patients with whom they have appointments" on public.patients;
create policy "Doctors can view patients with whom they have appointments"
  on public.patients for select
  using (public.doctor_has_appointment_with_patient(patients.id));

-- -----------------------------------------------------------------------------
-- 3. Fix appointments policies
-- -----------------------------------------------------------------------------
drop policy if exists "Patients can view own appointments" on public.appointments;
create policy "Patients can view own appointments"
  on public.appointments for select
  using (patient_id = public.current_patient_id());

drop policy if exists "Doctors can view own appointments" on public.appointments;
create policy "Doctors can view own appointments"
  on public.appointments for select
  using (doctor_id = public.current_doctor_id());

drop policy if exists "Patients can create own appointments" on public.appointments;
create policy "Patients can create own appointments"
  on public.appointments for insert
  with check (patient_id = public.current_patient_id());

drop policy if exists "Patients can update own appointments" on public.appointments;
create policy "Patients can update own appointments"
  on public.appointments for update
  using (patient_id = public.current_patient_id())
  with check (patient_id = public.current_patient_id());

drop policy if exists "Doctors can update own appointments" on public.appointments;
create policy "Doctors can update own appointments"
  on public.appointments for update
  using (doctor_id = public.current_doctor_id())
  with check (doctor_id = public.current_doctor_id());
