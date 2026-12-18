// =============================================================================
// MediConnect AI — Shared Domain Types & Enums
// =============================================================================

export const USER_ROLES = ['patient', 'doctor', 'admin', 'super_admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export type PortalType = 'patient' | 'doctor' | 'admin';

export const DOCTOR_VERIFICATION_STATUSES = [
  'draft',
  'pending',
  'under_review',
  'additional_info_required',
  'approved',
  'rejected',
  'suspended',
] as const;
export type DoctorVerificationStatus =
  (typeof DOCTOR_VERIFICATION_STATUSES)[number];

export const APPOINTMENT_STATUSES = [
  'scheduled',
  'confirmed',
  'completed',
  'cancelled',
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  'appointment',
  'verification',
  'system',
  'message',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const DOCTOR_DOCUMENT_TYPES = [
  'medical_degree',
  'academic_document',
  'medical_license',
  'board_certification',
  'government_id',
  'other',
] as const;
export type DoctorDocumentType = (typeof DOCTOR_DOCUMENT_TYPES)[number];

// =============================================================================
// Core Database Entities
// =============================================================================

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone?: string | null;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Patient {
  id: string;
  profile_id: string;
  date_of_birth?: string | null;
  gender?: string | null;
  blood_group?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  medical_notes?: string | null;
  created_at: string;
  updated_at: string;
  profile?: Profile | null;
}

export interface Doctor {
  id: string;
  profile_id: string;
  specialty: string;
  license_number: string;
  years_experience: number;
  date_of_birth?: string | null;
  medical_degree?: string | null;
  university?: string | null;
  graduation_year?: number | null;
  council_name?: string | null;
  council_registration_details?: string | null;
  clinic_name?: string | null;
  clinic_address?: string | null;
  city?: string | null;
  locality?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  google_place_id?: string | null;
  clinic_google_rating?: number | null;
  clinic_google_review_count?: number | null;
  availability_summary?: string | null;
  next_available_slot?: string | null;
  bio?: string | null;
  consultation_fee?: number | null;
  verification_status: DoctorVerificationStatus;
  is_accepting_patients: boolean;
  official_registry_verified?: boolean;
  registry_reference?: string | null;
  verification_notes?: string | null;
  requested_documents_note?: string | null;
  verified_at?: string | null;
  verified_by?: string | null;
  created_at: string;
  updated_at: string;
  profile?: Profile | null;
}

export interface DoctorApplication {
  id: string;
  doctor_id: string;
  profile_id: string;
  specialty: string;
  license_number: string;
  years_experience: number;
  date_of_birth?: string | null;
  medical_degree?: string | null;
  university?: string | null;
  graduation_year?: number | null;
  council_name?: string | null;
  council_registration_details?: string | null;
  clinic_name: string;
  clinic_address?: string | null;
  consultation_fee?: number | null;
  bio?: string | null;
  status: DoctorVerificationStatus;
  official_registry_verified?: boolean;
  registry_reference?: string | null;
  verification_notes?: string | null;
  rejection_reason?: string | null;
  requested_documents_note?: string | null;
  reviewer_notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  submitted_at: string;
  created_at: string;
  updated_at: string;
  profile?: Profile | null;
  doctor?: Doctor | null;
  documents?: DoctorDocument[];
}

export interface DoctorApplicationHistory {
  id: string;
  application_id: string;
  doctor_id: string;
  actor_id?: string | null;
  previous_status?: DoctorVerificationStatus | null;
  new_status: DoctorVerificationStatus;
  reason?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface DoctorDocument {
  id: string;
  application_id: string;
  doctor_id: string;
  profile_id: string;
  document_type: DoctorDocumentType;
  file_name: string;
  storage_path: string;
  mime_type?: string | null;
  file_size_bytes?: number | null;
  verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  scheduled_at: string;
  duration_minutes: number;
  status: AppointmentStatus;
  reason?: string | null;
  notes?: string | null;
  meeting_url?: string | null;
  created_at: string;
  updated_at: string;
  patient?: Patient | null;
  doctor?: Doctor | null;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  metadata?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id?: string | null;
  actor_role?: UserRole | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details?: Record<string, unknown> | null;
  ip_address?: string | null;
  created_at: string;
}

// =============================================================================
// Demo Data & API Response Wrappers
// =============================================================================

export interface DemoDataItem<T> {
  data: T;
  isDemo: boolean;
  source: 'demo' | 'live';
  label: string;
}

export type WithDemoFlag<T> = T & {
  isDemo?: boolean;
};

export type ApiResult<T> =
  | { data: T; error: null }
  | { data: null; error: string };

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type DoctorSortOption =
  | 'relevance'
  | 'experience_desc'
  | 'fee_asc'
  | 'fee_desc'
  | 'rating_desc'
  | 'distance_asc';

export interface DoctorDiscoveryFilters {
  query?: string;
  specialty?: string;
  city?: string;
  locality?: string;
  maxFee?: number;
  minExperience?: number;
  minRating?: number;
  availableOnly?: boolean;
  sortBy?: DoctorSortOption;
  userLatitude?: number;
  userLongitude?: number;
  page?: number;
  pageSize?: number;
}
