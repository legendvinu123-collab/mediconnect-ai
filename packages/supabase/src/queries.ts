import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ApiResult,
  Appointment,
  AppointmentStatus,
  AuditLog,
  Doctor,
  DoctorApplication,
  DoctorDocument,
  DoctorVerificationStatus,
  Notification,
  Patient,
  Profile,
  UserRole,
} from '@mediconnect/shared-types';
import { getErrorMessage } from '@mediconnect/shared-utils';
import { SUPABASE_NOT_CONFIGURED_ERROR } from './client';

function unconfigured<T>(): ApiResult<T> {
  return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
}

// =============================================================================
// Profiles
// =============================================================================

export async function getProfileById(
  client: SupabaseClient | null,
  userId: string
): Promise<ApiResult<Profile | null>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle<Profile>();
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: data ?? null, error: null };
}

export async function upsertProfile(
  client: SupabaseClient | null,
  input: {
    id: string;
    email: string;
    full_name: string;
    role: Exclude<UserRole, 'admin' | 'super_admin'>;
    phone?: string | null;
  }
): Promise<ApiResult<Profile>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('profiles')
    .upsert(input, { onConflict: 'id' })
    .select('*')
    .single<Profile>();
  if (error || !data) {
    return { data: null, error: getErrorMessage(error, 'Failed to save profile.') };
  }
  return { data, error: null };
}

// =============================================================================
// Patients
// =============================================================================

export async function getPatientByProfileId(
  client: SupabaseClient | null,
  profileId: string
): Promise<ApiResult<Patient | null>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('patients')
    .select('*, profile:profiles(*)')
    .eq('profile_id', profileId)
    .maybeSingle<Patient>();
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: data ?? null, error: null };
}

export async function upsertPatientProfile(
  client: SupabaseClient | null,
  input: {
    profile_id: string;
    date_of_birth?: string | null;
    gender?: string | null;
    blood_group?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_phone?: string | null;
    medical_notes?: string | null;
  }
): Promise<ApiResult<Patient>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('patients')
    .upsert(input, { onConflict: 'profile_id' })
    .select('*')
    .single<Patient>();
  if (error || !data) {
    return {
      data: null,
      error: getErrorMessage(error, 'Failed to save patient record.'),
    };
  }
  return { data, error: null };
}

// =============================================================================
// Doctors & Applications
// =============================================================================

export async function getVerifiedDoctors(
  client: SupabaseClient | null
): Promise<ApiResult<Doctor[]>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('doctors')
    .select('*, profile:profiles(*)')
    .eq('verification_status', 'approved')
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: (data ?? []) as Doctor[], error: null };
}

export async function getDoctorByProfileId(
  client: SupabaseClient | null,
  profileId: string
): Promise<ApiResult<Doctor | null>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('doctors')
    .select('*, profile:profiles(*)')
    .eq('profile_id', profileId)
    .maybeSingle<Doctor>();
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: data ?? null, error: null };
}

export async function createDoctorWithApplication(
  client: SupabaseClient | null,
  input: {
    profile_id: string;
    specialty: string;
    license_number: string;
    years_experience: number;
    clinic_name: string;
    bio?: string | null;
  }
): Promise<ApiResult<{ doctor: Doctor; application: DoctorApplication }>> {
  if (!client) return unconfigured();

  const { data: doctor, error: doctorError } = await client
    .from('doctors')
    .insert({
      profile_id: input.profile_id,
      specialty: input.specialty,
      license_number: input.license_number,
      years_experience: input.years_experience,
      clinic_name: input.clinic_name,
      bio: input.bio ?? null,
      verification_status: 'pending',
      is_accepting_patients: false,
    })
    .select('*')
    .single<Doctor>();

  if (doctorError || !doctor) {
    return {
      data: null,
      error: getErrorMessage(doctorError, 'Failed to create doctor profile.'),
    };
  }

  const { data: application, error: appError } = await client
    .from('doctor_applications')
    .insert({
      doctor_id: doctor.id,
      profile_id: input.profile_id,
      specialty: input.specialty,
      license_number: input.license_number,
      years_experience: input.years_experience,
      clinic_name: input.clinic_name,
      status: 'pending',
    })
    .select('*')
    .single<DoctorApplication>();

  if (appError || !application) {
    return {
      data: null,
      error: getErrorMessage(appError, 'Failed to submit doctor application.'),
    };
  }

  return { data: { doctor, application }, error: null };
}

export async function getDoctorApplicationByProfileId(
  client: SupabaseClient | null,
  profileId: string
): Promise<ApiResult<DoctorApplication | null>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('doctor_applications')
    .select('*, profile:profiles(*), doctor:doctors(*), documents:doctor_documents(*)')
    .eq('profile_id', profileId)
    .order('submitted_at', { ascending: false })
    .limit(1)
    .maybeSingle<DoctorApplication>();
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: data ?? null, error: null };
}

export async function listDoctorApplications(
  client: SupabaseClient | null,
  status?: DoctorVerificationStatus
): Promise<ApiResult<DoctorApplication[]>> {
  if (!client) return unconfigured();
  let query = client
    .from('doctor_applications')
    .select('*, profile:profiles(*), doctor:doctors(*), documents:doctor_documents(*)')
    .order('submitted_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: (data ?? []) as DoctorApplication[], error: null };
}

export async function reviewDoctorApplication(
  client: SupabaseClient | null,
  input: {
    applicationId: string;
    doctorId: string;
    status: DoctorVerificationStatus;
    reviewerNotes?: string | null;
    reviewedBy: string;
  }
): Promise<ApiResult<DoctorApplication>> {
  if (!client) return unconfigured();
  const now = new Date().toISOString();

  const { data: application, error: appError } = await client
    .from('doctor_applications')
    .update({
      status: input.status,
      reviewer_notes: input.reviewerNotes ?? null,
      reviewed_by: input.reviewedBy,
      reviewed_at: now,
    })
    .eq('id', input.applicationId)
    .select('*')
    .single<DoctorApplication>();

  if (appError || !application) {
    return {
      data: null,
      error: getErrorMessage(appError, 'Failed to update application status.'),
    };
  }

  const { error: doctorError } = await client
    .from('doctors')
    .update({
      verification_status: input.status,
      is_accepting_patients: input.status === 'approved',
      verified_at: input.status === 'approved' ? now : null,
      verified_by: input.status === 'approved' ? input.reviewedBy : null,
    })
    .eq('id', input.doctorId);

  if (doctorError) {
    return {
      data: null,
      error: getErrorMessage(doctorError, 'Failed to update doctor verification.'),
    };
  }

  return { data: application, error: null };
}

export async function listDoctorDocuments(
  client: SupabaseClient | null,
  applicationId: string
): Promise<ApiResult<DoctorDocument[]>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('doctor_documents')
    .select('*')
    .eq('application_id', applicationId)
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: (data ?? []) as DoctorDocument[], error: null };
}

// =============================================================================
// Appointments
// =============================================================================

export async function listAppointmentsForPatient(
  client: SupabaseClient | null,
  patientId: string
): Promise<ApiResult<Appointment[]>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('appointments')
    .select('*, doctor:doctors(*, profile:profiles(*))')
    .eq('patient_id', patientId)
    .order('scheduled_at', { ascending: true });
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: (data ?? []) as Appointment[], error: null };
}

export async function listAppointmentsForDoctor(
  client: SupabaseClient | null,
  doctorId: string
): Promise<ApiResult<Appointment[]>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('appointments')
    .select('*, patient:patients(*, profile:profiles(*))')
    .eq('doctor_id', doctorId)
    .order('scheduled_at', { ascending: true });
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: (data ?? []) as Appointment[], error: null };
}

export async function createAppointment(
  client: SupabaseClient | null,
  input: {
    patient_id: string;
    doctor_id: string;
    scheduled_at: string;
    duration_minutes?: number;
    reason?: string | null;
  }
): Promise<ApiResult<Appointment>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('appointments')
    .insert({
      patient_id: input.patient_id,
      doctor_id: input.doctor_id,
      scheduled_at: input.scheduled_at,
      duration_minutes: input.duration_minutes ?? 30,
      reason: input.reason ?? null,
      status: 'scheduled',
    })
    .select('*')
    .single<Appointment>();
  if (error || !data) {
    return {
      data: null,
      error: getErrorMessage(error, 'Failed to schedule appointment.'),
    };
  }
  return { data, error: null };
}

export async function updateAppointmentStatus(
  client: SupabaseClient | null,
  appointmentId: string,
  status: AppointmentStatus
): Promise<ApiResult<Appointment>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('appointments')
    .update({ status })
    .eq('id', appointmentId)
    .select('*')
    .single<Appointment>();
  if (error || !data) {
    return {
      data: null,
      error: getErrorMessage(error, 'Failed to update appointment.'),
    };
  }
  return { data, error: null };
}

// =============================================================================
// Notifications & Audit Logs
// =============================================================================

export async function listNotifications(
  client: SupabaseClient | null,
  userId: string
): Promise<ApiResult<Notification[]>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: (data ?? []) as Notification[], error: null };
}

export async function markNotificationRead(
  client: SupabaseClient | null,
  notificationId: string
): Promise<ApiResult<Notification>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .select('*')
    .single<Notification>();
  if (error || !data) {
    return {
      data: null,
      error: getErrorMessage(error, 'Failed to mark notification as read.'),
    };
  }
  return { data, error: null };
}

export async function listAuditLogs(
  client: SupabaseClient | null,
  limit = 25
): Promise<ApiResult<AuditLog[]>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: (data ?? []) as AuditLog[], error: null };
}

export async function createAuditLog(
  client: SupabaseClient | null,
  input: {
    actor_id?: string | null;
    actor_role?: UserRole | null;
    action: string;
    entity_type: string;
    entity_id?: string | null;
    details?: Record<string, unknown> | null;
  }
): Promise<ApiResult<AuditLog>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('audit_logs')
    .insert(input)
    .select('*')
    .single<AuditLog>();
  if (error || !data) {
    return {
      data: null,
      error: getErrorMessage(error, 'Failed to record audit log.'),
    };
  }
  return { data, error: null };
}
