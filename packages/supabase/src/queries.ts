import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ApiResult,
  Appointment,
  AppointmentStatus,
  AuditLog,
  Doctor,
  DoctorApplication,
  DoctorApplicationHistory,
  DoctorDiscoveryFilters,
  DoctorDocument,
  DoctorVerificationStatus,
  Notification,
  PaginatedResult,
  Patient,
  Profile,
  UserRole,
} from '@mediconnect/shared-types';
import { calculateDistanceKm, getErrorMessage } from '@mediconnect/shared-utils';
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

const PUBLIC_VERIFIED_DOCTOR_SELECT =
  'id, profile_id, full_name, avatar_url, specialty, years_experience, medical_degree, university, graduation_year, council_name, clinic_name, clinic_address, city, locality, latitude, longitude, availability_summary, next_available_slot, bio, consultation_fee, verification_status, is_accepting_patients, verified_at, created_at, updated_at';

function mapPublicDoctorRow(row: Record<string, unknown>): Doctor {
  const fullName =
    typeof row.full_name === 'string' && row.full_name.trim()
      ? row.full_name
      : 'Verified Doctor';
  const avatarUrl =
    typeof row.avatar_url === 'string' ? row.avatar_url : null;
  return {
    ...(row as unknown as Doctor),
    license_number: '',
    profile: {
      id: String(row.profile_id ?? ''),
      email: '',
      full_name: fullName,
      role: 'doctor',
      avatar_url: avatarUrl,
      created_at: String(row.created_at ?? ''),
      updated_at: String(row.updated_at ?? ''),
    },
  };
}

export async function getVerifiedDoctors(
  client: SupabaseClient | null
): Promise<ApiResult<Doctor[]>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('public_verified_doctors')
    .select(PUBLIC_VERIFIED_DOCTOR_SELECT)
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: getErrorMessage(error) };
  return {
    data: (data ?? []).map((row) =>
      mapPublicDoctorRow(row as unknown as Record<string, unknown>)
    ),
    error: null,
  };
}

export async function searchVerifiedDoctors(
  client: SupabaseClient | null,
  filters: DoctorDiscoveryFilters = {}
): Promise<ApiResult<PaginatedResult<Doctor>>> {
  if (!client) return unconfigured();

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.max(1, Math.min(50, filters.pageSize ?? 12));

  let query = client
    .from('public_verified_doctors')
    .select(PUBLIC_VERIFIED_DOCTOR_SELECT);

  if (filters.specialty?.trim()) {
    query = query.ilike('specialty', `%${filters.specialty.trim().slice(0, 100)}%`);
  }
  if (filters.city?.trim()) {
    query = query.ilike('city', `%${filters.city.trim().slice(0, 100)}%`);
  }
  if (filters.locality?.trim()) {
    query = query.ilike('locality', `%${filters.locality.trim().slice(0, 100)}%`);
  }
  if (typeof filters.maxFee === 'number' && !Number.isNaN(filters.maxFee)) {
    query = query.lte('consultation_fee', filters.maxFee);
  }
  if (
    typeof filters.minExperience === 'number' &&
    !Number.isNaN(filters.minExperience)
  ) {
    query = query.gte('years_experience', filters.minExperience);
  }
  if (filters.availableOnly) {
    query = query.not('next_available_slot', 'is', null);
  }

  const { data, error } = await query;
  if (error) return { data: null, error: getErrorMessage(error) };

  let doctors = (data ?? []).map((row) =>
    mapPublicDoctorRow(row as unknown as Record<string, unknown>)
  );

  if (filters.query?.trim()) {
    const q = filters.query.trim().toLowerCase().slice(0, 120);
    doctors = doctors.filter((doc) => {
      const haystacks = [
        doc.profile?.full_name,
        doc.specialty,
        doc.city,
        doc.locality,
        doc.clinic_name,
        doc.clinic_address,
        doc.medical_degree,
      ];
      return haystacks.some((val) => val?.toLowerCase().includes(q));
    });
  }

  const sortBy = filters.sortBy ?? 'relevance';
  doctors.sort((a, b) => {
    switch (sortBy) {
      case 'experience_desc':
        return (b.years_experience ?? 0) - (a.years_experience ?? 0);
      case 'fee_asc':
        return (
          (a.consultation_fee ?? Number.MAX_SAFE_INTEGER) -
          (b.consultation_fee ?? Number.MAX_SAFE_INTEGER)
        );
      case 'fee_desc':
        return (b.consultation_fee ?? -1) - (a.consultation_fee ?? -1);
      case 'rating_desc':
        return (b.years_experience ?? 0) - (a.years_experience ?? 0);
      case 'distance_asc': {
        if (
          typeof filters.userLatitude !== 'number' ||
          typeof filters.userLongitude !== 'number'
        ) {
          return 0;
        }
        const distA =
          typeof a.latitude === 'number' && typeof a.longitude === 'number'
            ? calculateDistanceKm(
                filters.userLatitude,
                filters.userLongitude,
                a.latitude,
                a.longitude
              )
            : Number.MAX_SAFE_INTEGER;
        const distB =
          typeof b.latitude === 'number' && typeof b.longitude === 'number'
            ? calculateDistanceKm(
                filters.userLatitude,
                filters.userLongitude,
                b.latitude,
                b.longitude
              )
            : Number.MAX_SAFE_INTEGER;
        return distA - distB;
      }
      case 'relevance':
      default:
        return (b.years_experience ?? 0) - (a.years_experience ?? 0);
    }
  });

  const total = doctors.length;
  const start = (page - 1) * pageSize;
  const items = doctors.slice(start, start + pageSize);

  return {
    data: { items, total, page, pageSize },
    error: null,
  };
}

export async function getVerifiedDoctorById(
  client: SupabaseClient | null,
  doctorId: string
): Promise<ApiResult<Doctor | null>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('public_verified_doctors')
    .select(PUBLIC_VERIFIED_DOCTOR_SELECT)
    .eq('id', doctorId)
    .maybeSingle();
  if (error) return { data: null, error: getErrorMessage(error) };
  if (!data) return { data: null, error: null };
  return {
    data: mapPublicDoctorRow(data as unknown as Record<string, unknown>),
    error: null,
  };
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

export interface CreateDoctorWithApplicationInput {
  profile_id: string;
  specialty: string;
  license_number: string;
  years_experience: number;
  clinic_name: string;
  phone?: string | null;
  date_of_birth?: string | null;
  medical_degree?: string | null;
  university?: string | null;
  graduation_year?: number | null;
  council_name?: string | null;
  council_registration_details?: string | null;
  clinic_address?: string | null;
  city?: string | null;
  locality?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  consultation_fee?: number | null;
  bio?: string | null;
  status?: 'draft' | 'pending';
}

export async function createDoctorWithApplication(
  client: SupabaseClient | null,
  input: CreateDoctorWithApplicationInput
): Promise<ApiResult<{ doctor: Doctor; application: DoctorApplication }>> {
  if (!client) return unconfigured();

  const targetStatus: 'draft' | 'pending' = input.status ?? 'pending';

  if (input.phone !== undefined) {
    await client
      .from('profiles')
      .update({ phone: input.phone })
      .eq('id', input.profile_id);
  }

  const { data: doctor, error: doctorError } = await client
    .from('doctors')
    .upsert(
      {
        profile_id: input.profile_id,
        specialty: input.specialty,
        license_number: input.license_number,
        years_experience: input.years_experience,
        date_of_birth: input.date_of_birth ?? null,
        medical_degree: input.medical_degree ?? null,
        university: input.university ?? null,
        graduation_year: input.graduation_year ?? null,
        council_name: input.council_name ?? null,
        council_registration_details: input.council_registration_details ?? null,
        clinic_name: input.clinic_name,
        clinic_address: input.clinic_address ?? null,
        city: input.city ?? null,
        locality: input.locality ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        consultation_fee: input.consultation_fee ?? null,
        bio: input.bio ?? null,
        verification_status: targetStatus,
        is_accepting_patients: false,
      },
      { onConflict: 'profile_id' }
    )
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
      date_of_birth: input.date_of_birth ?? null,
      medical_degree: input.medical_degree ?? null,
      university: input.university ?? null,
      graduation_year: input.graduation_year ?? null,
      council_name: input.council_name ?? null,
      council_registration_details: input.council_registration_details ?? null,
      clinic_name: input.clinic_name,
      clinic_address: input.clinic_address ?? null,
      consultation_fee: input.consultation_fee ?? null,
      bio: input.bio ?? null,
      status: targetStatus,
    })
    .select('*')
    .single<DoctorApplication>();

  if (appError || !application) {
    return {
      data: null,
      error: getErrorMessage(appError, 'Failed to submit doctor application.'),
    };
  }

  await client.from('doctor_application_history').insert({
    application_id: application.id,
    doctor_id: doctor.id,
    actor_id: input.profile_id,
    previous_status: null,
    new_status: targetStatus,
    reason:
      targetStatus === 'draft'
        ? 'Application saved as draft'
        : 'Application submitted for verification',
  });

  return { data: { doctor, application }, error: null };
}

export async function submitDraftApplication(
  client: SupabaseClient | null,
  input: {
    applicationId: string;
    doctorId: string;
    profileId: string;
  }
): Promise<ApiResult<DoctorApplication>> {
  if (!client) return unconfigured();

  const { data: application, error: appError } = await client
    .from('doctor_applications')
    .update({
      status: 'pending',
      submitted_at: new Date().toISOString(),
    })
    .eq('id', input.applicationId)
    .eq('profile_id', input.profileId)
    .select('*')
    .single<DoctorApplication>();

  if (appError || !application) {
    return {
      data: null,
      error: getErrorMessage(appError, 'Failed to submit draft application.'),
    };
  }

  const { error: doctorError } = await client
    .from('doctors')
    .update({ verification_status: 'pending' })
    .eq('id', input.doctorId)
    .eq('profile_id', input.profileId);

  if (doctorError) {
    return {
      data: null,
      error: getErrorMessage(doctorError, 'Failed to update doctor status.'),
    };
  }

  await client.from('doctor_application_history').insert({
    application_id: input.applicationId,
    doctor_id: input.doctorId,
    actor_id: input.profileId,
    previous_status: 'draft',
    new_status: 'pending',
    reason: 'Draft submitted for verification',
  });

  return { data: application, error: null };
}

export async function resubmitDoctorApplication(
  client: SupabaseClient | null,
  input: {
    applicationId: string;
    doctorId: string;
    profileId: string;
    notes?: string | null;
  }
): Promise<ApiResult<DoctorApplication>> {
  if (!client) return unconfigured();

  const { data: application, error: appError } = await client
    .from('doctor_applications')
    .update({
      status: 'pending',
      submitted_at: new Date().toISOString(),
    })
    .eq('id', input.applicationId)
    .eq('profile_id', input.profileId)
    .select('*')
    .single<DoctorApplication>();

  if (appError || !application) {
    return {
      data: null,
      error: getErrorMessage(appError, 'Failed to resubmit application.'),
    };
  }

  const { error: doctorError } = await client
    .from('doctors')
    .update({ verification_status: 'pending' })
    .eq('id', input.doctorId)
    .eq('profile_id', input.profileId);

  if (doctorError) {
    return {
      data: null,
      error: getErrorMessage(doctorError, 'Failed to update doctor status.'),
    };
  }

  await client.from('doctor_application_history').insert({
    application_id: input.applicationId,
    doctor_id: input.doctorId,
    actor_id: input.profileId,
    previous_status: 'additional_info_required',
    new_status: 'pending',
    reason: 'Additional documents/information submitted',
    notes: input.notes ?? null,
  });

  return { data: application, error: null };
}

export async function listDoctorApplicationHistory(
  client: SupabaseClient | null,
  applicationId: string
): Promise<ApiResult<DoctorApplicationHistory[]>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('doctor_application_history')
    .select('*')
    .eq('application_id', applicationId)
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: getErrorMessage(error) };
  return { data: (data ?? []) as DoctorApplicationHistory[], error: null };
}

export async function createVerificationNotification(
  client: SupabaseClient | null,
  input: {
    userId: string;
    title: string;
    message: string;
    metadata?: Record<string, unknown> | null;
  }
): Promise<ApiResult<Notification>> {
  if (!client) return unconfigured();
  const { data, error } = await client
    .from('notifications')
    .insert({
      user_id: input.userId,
      type: 'verification',
      title: input.title,
      message: input.message,
      is_read: false,
      metadata: input.metadata ?? null,
    })
    .select('*')
    .single<Notification>();
  if (error || !data) {
    return {
      data: null,
      error: getErrorMessage(error, 'Failed to create notification.'),
    };
  }
  return { data, error: null };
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

export type AdminReviewActionStatus =
  | 'under_review'
  | 'additional_info_required'
  | 'approved'
  | 'rejected'
  | 'suspended';

export interface ReviewDoctorApplicationInput {
  applicationId: string;
  doctorId: string;
  profileId?: string;
  status: AdminReviewActionStatus | DoctorVerificationStatus;
  reviewerNotes?: string | null;
  verificationNotes?: string | null;
  rejectionReason?: string | null;
  requestedDocumentsNote?: string | null;
  officialRegistryVerified?: boolean;
  registryReference?: string | null;
  reviewedBy: string;
}

const NOTIFICATION_COPY: Record<string, { title: string; message: string }> = {
  under_review: {
    title: 'Application Under Review',
    message:
      'An administrator is currently reviewing your medical credentials and registration details.',
  },
  additional_info_required: {
    title: 'Additional Information Required',
    message:
      'Please review the requested documents or clarifications and resubmit your doctor application.',
  },
  approved: {
    title: 'Doctor Verification Approved',
    message:
      'Your credentials have been verified. Your profile is now live and visible to patients.',
  },
  rejected: {
    title: 'Doctor Application Rejected',
    message:
      'Your doctor verification application was not approved. Please review the reason provided.',
  },
  suspended: {
    title: 'Doctor Account Suspended',
    message:
      'Your verified doctor status has been suspended by an administrator.',
  },
};

export async function reviewDoctorApplication(
  client: SupabaseClient | null,
  input: ReviewDoctorApplicationInput
): Promise<ApiResult<DoctorApplication>> {
  if (!client) return unconfigured();
  const now = new Date().toISOString();

  const { data: existingApp } = await client
    .from('doctor_applications')
    .select('status, profile_id')
    .eq('id', input.applicationId)
    .maybeSingle<{ status: DoctorVerificationStatus; profile_id: string }>();

  const previousStatus = existingApp?.status ?? null;
  const targetProfileId = input.profileId ?? existingApp?.profile_id ?? null;

  const { data: application, error: appError } = await client
    .from('doctor_applications')
    .update({
      status: input.status,
      reviewer_notes: input.reviewerNotes ?? input.verificationNotes ?? null,
      verification_notes: input.verificationNotes ?? input.reviewerNotes ?? null,
      rejection_reason: input.rejectionReason ?? null,
      requested_documents_note: input.requestedDocumentsNote ?? null,
      official_registry_verified: input.officialRegistryVerified ?? false,
      registry_reference: input.registryReference ?? null,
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

  const reason =
    input.rejectionReason ??
    input.requestedDocumentsNote ??
    input.verificationNotes ??
    input.reviewerNotes ??
    null;

  await client.from('doctor_application_history').insert({
    application_id: input.applicationId,
    doctor_id: input.doctorId,
    actor_id: input.reviewedBy,
    previous_status: previousStatus,
    new_status: input.status,
    reason,
    notes: input.verificationNotes ?? input.reviewerNotes ?? null,
  });

  await createAuditLog(client, {
    actor_id: input.reviewedBy,
    actor_role: 'super_admin',
    action: `doctor_application_${input.status}`,
    entity_type: 'doctor_application',
    entity_id: input.applicationId,
    details: {
      doctor_id: input.doctorId,
      previous_status: previousStatus,
      new_status: input.status,
      official_registry_verified: input.officialRegistryVerified ?? false,
      registry_reference: input.registryReference ?? null,
      reason,
    },
  });

  if (targetProfileId) {
    const copy = NOTIFICATION_COPY[input.status] ?? {
      title: 'Application Status Updated',
      message: `Your doctor verification status is now ${input.status}.`,
    };
    const detailSuffix = reason ? ` Note: ${reason}` : '';
    await createVerificationNotification(client, {
      userId: targetProfileId,
      title: copy.title,
      message: `${copy.message}${detailSuffix}`,
      metadata: {
        application_id: input.applicationId,
        status: input.status,
      },
    });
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
