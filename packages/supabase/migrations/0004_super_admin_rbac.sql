-- =============================================================================
-- MediConnect AI — 0004_super_admin_rbac.sql
-- Strict Super Admin RBAC, role escalation prevention, and profile policies
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Authorized Super Admin Email Helper
-- -----------------------------------------------------------------------------
create or replace function public.authorized_super_admin_email()
returns text
language sql
immutable
as $$
  select 'vinaykumard45678@gmail.com'::text;
$$;

-- -----------------------------------------------------------------------------
-- 2. Update handle_new_user() trigger function
-- -----------------------------------------------------------------------------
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
  if lower(coalesce(new.email, '')) = public.authorized_super_admin_email() then
    assigned_role := 'super_admin';
  else
    requested_role := coalesce(new.raw_user_meta_data->>'role', 'patient');
    if requested_role = 'doctor' then
      assigned_role := 'doctor';
    else
      assigned_role := 'patient';
    end if;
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
-- 3. One-time role normalization for existing profiles
-- -----------------------------------------------------------------------------
update public.profiles
set role = 'super_admin'
where lower(email) = public.authorized_super_admin_email()
  and role::text <> 'super_admin';

update public.profiles
set role = 'patient'
where lower(email) <> public.authorized_super_admin_email()
  and role::text in ('admin', 'super_admin');

-- -----------------------------------------------------------------------------
-- 4. Update public.is_admin() to require super_admin + authorized email
-- -----------------------------------------------------------------------------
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
      and lower(p.email) = public.authorized_super_admin_email()
  );
$$;

-- -----------------------------------------------------------------------------
-- 5. Prevent non-privileged role changes on public.profiles
-- -----------------------------------------------------------------------------
create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role then
    if coalesce(auth.role(), '') <> 'service_role'
       and current_user not in ('postgres', 'supabase_admin') then
      raise exception 'Role modification is restricted to privileged database administrators.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_role_change on public.profiles;
create trigger trg_prevent_profile_role_change
  before update on public.profiles
  for each row execute function public.prevent_profile_role_change();

-- -----------------------------------------------------------------------------
-- 6. Tighten profile insert policy so clients can only insert patient/doctor
-- -----------------------------------------------------------------------------
drop policy if exists "Users can insert own non-admin profile" on public.profiles;
create policy "Users can insert own non-admin profile"
  on public.profiles for insert
  with check (
    auth.uid() = id
    and role::text in ('patient', 'doctor')
  );
