-- =============================================================================
-- MediConnect AI — 0002_rls_policies.sql
-- Row Level Security (RLS) policies and private storage bucket configuration
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper Security Functions
-- -----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

-- -----------------------------------------------------------------------------
-- Enable RLS on ALL 8 tables
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.doctors enable row level security;
alter table public.doctor_applications enable row level security;
alter table public.doctor_documents enable row level security;
alter table public.appointments enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- -----------------------------------------------------------------------------
-- 1. profiles RLS
-- -----------------------------------------------------------------------------
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Admins can view all profiles"
  on public.profiles for select
  using (public.is_admin());

create policy "Users can view approved doctor profiles"
  on public.profiles for select
  using (
    exists (
      select 1 from public.doctors d
      where d.profile_id = profiles.id
        and d.verification_status = 'approved'
    )
  );

create policy "Doctors can view profiles of their appointment patients"
  on public.profiles for select
  using (
    exists (
      select 1
      from public.patients pt
      join public.appointments a on a.patient_id = pt.id
      join public.doctors d on d.id = a.doctor_id
      where pt.profile_id = profiles.id
        and d.profile_id = auth.uid()
    )
  );

create policy "Users can insert own non-admin profile"
  on public.profiles for insert
  with check (
    auth.uid() = id
    and role <> 'admin'
  );

create policy "Users can update own profile without escalating role"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

create policy "Admins can update any profile"
  on public.profiles for update
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- 2. patients RLS (strictly isolated to owning patient, assigned doctor, or admin)
-- -----------------------------------------------------------------------------
create policy "Patients can view own record"
  on public.patients for select
  using (profile_id = auth.uid());

create policy "Doctors can view patients with whom they have appointments"
  on public.patients for select
  using (
    exists (
      select 1
      from public.appointments a
      join public.doctors d on d.id = a.doctor_id
      where a.patient_id = patients.id
        and d.profile_id = auth.uid()
    )
  );

create policy "Admins can view all patients"
  on public.patients for select
  using (public.is_admin());

create policy "Patients can insert own record"
  on public.patients for insert
  with check (profile_id = auth.uid());

create policy "Patients can update own record"
  on public.patients for update
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 3. doctors RLS (applicants cannot self-approve)
-- -----------------------------------------------------------------------------
create policy "Anyone authenticated or public can view approved doctors"
  on public.doctors for select
  using (verification_status = 'approved');

create policy "Doctors can view own record"
  on public.doctors for select
  using (profile_id = auth.uid());

create policy "Admins can view all doctors"
  on public.doctors for select
  using (public.is_admin());

create policy "Doctors can insert own pending record"
  on public.doctors for insert
  with check (
    profile_id = auth.uid()
    and verification_status = 'pending'
    and is_accepting_patients = false
    and verified_at is null
    and verified_by is null
  );

create policy "Doctors can update own profile fields without changing verification"
  on public.doctors for update
  using (profile_id = auth.uid())
  with check (
    profile_id = auth.uid()
    and verification_status = (select d.verification_status from public.doctors d where d.id = doctors.id)
    and verified_at is not distinct from (select d.verified_at from public.doctors d where d.id = doctors.id)
    and verified_by is not distinct from (select d.verified_by from public.doctors d where d.id = doctors.id)
  );

create policy "Admins can update any doctor verification and status"
  on public.doctors for update
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- 4. doctor_applications RLS (only admins can approve/reject/review)
-- -----------------------------------------------------------------------------
create policy "Applicants can view own applications"
  on public.doctor_applications for select
  using (profile_id = auth.uid());

create policy "Admins can view all doctor applications"
  on public.doctor_applications for select
  using (public.is_admin());

create policy "Applicants can submit pending application"
  on public.doctor_applications for insert
  with check (
    profile_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );

create policy "Only admins can review or update doctor applications"
  on public.doctor_applications for update
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- 5. doctor_documents RLS (private credential documents)
-- -----------------------------------------------------------------------------
create policy "Applicants can view own documents"
  on public.doctor_documents for select
  using (profile_id = auth.uid());

create policy "Admins can view all doctor documents"
  on public.doctor_documents for select
  using (public.is_admin());

create policy "Applicants can upload own unverified documents"
  on public.doctor_documents for insert
  with check (
    profile_id = auth.uid()
    and verified = false
  );

create policy "Applicants can delete own unverified documents"
  on public.doctor_documents for delete
  using (
    profile_id = auth.uid()
    and verified = false
  );

create policy "Admins can update doctor documents"
  on public.doctor_documents for update
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- 6. appointments RLS
-- -----------------------------------------------------------------------------
create policy "Patients can view own appointments"
  on public.appointments for select
  using (
    exists (
      select 1 from public.patients p
      where p.id = appointments.patient_id
        and p.profile_id = auth.uid()
    )
  );

create policy "Doctors can view assigned appointments"
  on public.appointments for select
  using (
    exists (
      select 1 from public.doctors d
      where d.id = appointments.doctor_id
        and d.profile_id = auth.uid()
    )
  );

create policy "Admins can view all appointments"
  on public.appointments for select
  using (public.is_admin());

create policy "Patients can create own appointments with approved doctors"
  on public.appointments for insert
  with check (
    exists (
      select 1 from public.patients p
      where p.id = appointments.patient_id
        and p.profile_id = auth.uid()
    )
    and exists (
      select 1 from public.doctors d
      where d.id = appointments.doctor_id
        and d.verification_status = 'approved'
    )
  );

create policy "Patients can update own appointments"
  on public.appointments for update
  using (
    exists (
      select 1 from public.patients p
      where p.id = appointments.patient_id
        and p.profile_id = auth.uid()
    )
  );

create policy "Doctors can update assigned appointments"
  on public.appointments for update
  using (
    exists (
      select 1 from public.doctors d
      where d.id = appointments.doctor_id
        and d.profile_id = auth.uid()
    )
  );

create policy "Admins can manage all appointments"
  on public.appointments for all
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- 7. notifications RLS
-- -----------------------------------------------------------------------------
create policy "Users can view own notifications"
  on public.notifications for select
  using (user_id = auth.uid());

create policy "Users can mark own notifications as read"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Admins can manage notifications"
  on public.notifications for all
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- 8. audit_logs RLS (immutable, admin-readable)
-- -----------------------------------------------------------------------------
create policy "Only admins can view audit logs"
  on public.audit_logs for select
  using (public.is_admin());

create policy "Authenticated users can insert own audit logs"
  on public.audit_logs for insert
  with check (
    auth.uid() is not null
    and (actor_id is null or actor_id = auth.uid() or public.is_admin())
  );

-- -----------------------------------------------------------------------------
-- Private Storage Bucket: doctor-documents
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('doctor-documents', 'doctor-documents', false)
on conflict (id) do update set public = false;

create policy "Applicants can upload own doctor documents"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'doctor-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Applicants can view own doctor documents"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'doctor-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Applicants can delete own doctor documents"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'doctor-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Admins can view all doctor documents in storage"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'doctor-documents'
    and public.is_admin()
  );
