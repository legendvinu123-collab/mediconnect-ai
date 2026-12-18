import type {
  AppointmentStatus,
  DoctorDocumentType,
  DoctorVerificationStatus,
  UserRole,
} from '@mediconnect/shared-types';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface StatusMeta {
  label: string;
  tone: StatusTone;
  colorClass: string;
}

const VERIFICATION_STATUS_MAP: Record<DoctorVerificationStatus, StatusMeta> = {
  pending: {
    label: 'Pending Review',
    tone: 'warning',
    colorClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  under_review: {
    label: 'Under Review',
    tone: 'info',
    colorClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  approved: {
    label: 'Approved',
    tone: 'success',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    tone: 'danger',
    colorClass: 'bg-red-50 text-red-700 border-red-200',
  },
};

const APPOINTMENT_STATUS_MAP: Record<AppointmentStatus, StatusMeta> = {
  scheduled: {
    label: 'Scheduled',
    tone: 'info',
    colorClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  confirmed: {
    label: 'Confirmed',
    tone: 'success',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  completed: {
    label: 'Completed',
    tone: 'neutral',
    colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  cancelled: {
    label: 'Cancelled',
    tone: 'danger',
    colorClass: 'bg-red-50 text-red-700 border-red-200',
  },
};

const USER_ROLE_LABELS: Record<UserRole, string> = {
  patient: 'Patient',
  doctor: 'Doctor',
  admin: 'Administrator',
  super_admin: 'Super Admin',
};

const DOCUMENT_TYPE_LABELS: Record<DoctorDocumentType, string> = {
  medical_license: 'Medical License',
  board_certification: 'Board Certification',
  government_id: 'Government ID',
  other: 'Supporting Document',
};

export function getVerificationStatusMeta(
  status: DoctorVerificationStatus
): StatusMeta {
  return VERIFICATION_STATUS_MAP[status];
}

export function getAppointmentStatusMeta(
  status: AppointmentStatus
): StatusMeta {
  return APPOINTMENT_STATUS_MAP[status];
}

export function getUserRoleLabel(role: UserRole): string {
  return USER_ROLE_LABELS[role];
}

export function getDocumentTypeLabel(docType: DoctorDocumentType): string {
  return DOCUMENT_TYPE_LABELS[docType];
}
