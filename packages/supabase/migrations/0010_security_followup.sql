-- =============================================================================
-- MediConnect AI — 0010_security_followup.sql
-- Stage-2 security verification follow-up fixes:
-- 1. Explicitly revoke default PUBLIC privileges on public_verified_doctors view.
-- 2. Lock completed/cancelled appointments from patient edits to scheduled_at/reason.
--
-- IMPORTANT: Do NOT run automatically against production. Apply manually only
-- after reviewing.
-- =============================================================================

revoke all on public.public_verified_doctors from public;
grant select on public.public_verified_doctors to anon, authenticated;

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
    if old.status::text in ('completed', 'cancelled') then
      raise exception 'Completed or cancelled appointments cannot be modified by patients.';
    end if;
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
