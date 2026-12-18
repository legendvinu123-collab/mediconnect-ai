import type { Appointment, Doctor } from '@mediconnect/shared-types';

export interface DemoDoctorCard {
  id: string;
  name: string;
  specialty: string;
  clinic: string;
  experienceYears: number;
  nextAvailable: string;
  consultationFee: number;
  bio: string;
  isDemo: true;
}

export interface DemoAppointmentCard {
  id: string;
  doctorName: string;
  specialty: string;
  clinic: string;
  scheduledAt: string;
  durationMinutes: number;
  status: Appointment['status'];
  reason: string;
  meetingUrl?: string;
  isDemo: true;
}

export const DEMO_DOCTORS: DemoDoctorCard[] = [
  {
    id: 'demo-doc-1',
    name: 'Dr. Elena Rostova, MD',
    specialty: 'Cardiology',
    clinic: 'Heart & Vascular Care Center',
    experienceYears: 12,
    nextAvailable: 'Tomorrow, 10:00 AM',
    consultationFee: 120,
    bio: 'Board-certified cardiologist focusing on preventive heart health and hypertension management.',
    isDemo: true,
  },
  {
    id: 'demo-doc-2',
    name: 'Dr. Marcus Vance, MD',
    specialty: 'Internal Medicine',
    clinic: 'Metro Primary Health Clinic',
    experienceYears: 9,
    nextAvailable: 'Today, 4:30 PM',
    consultationFee: 85,
    bio: 'Primary care physician specializing in chronic care coordination and annual wellness exams.',
    isDemo: true,
  },
  {
    id: 'demo-doc-3',
    name: 'Dr. Priya Nair, MD',
    specialty: 'Dermatology',
    clinic: 'ClearSkin Medical Associates',
    experienceYears: 7,
    nextAvailable: 'Thu, 11:15 AM',
    consultationFee: 110,
    bio: 'Clinical dermatologist offering virtual skin evaluations and evidence-based treatment plans.',
    isDemo: true,
  },
  {
    id: 'demo-doc-4',
    name: 'Dr. Samuel Chen, MD',
    specialty: 'Pediatrics',
    clinic: 'BrightFuture Family Clinic',
    experienceYears: 14,
    nextAvailable: 'Fri, 9:30 AM',
    consultationFee: 90,
    bio: 'Pediatrician dedicated to childhood preventive care, immunizations, and family guidance.',
    isDemo: true,
  },
];

export const DEMO_APPOINTMENTS: DemoAppointmentCard[] = [
  {
    id: 'demo-appt-1',
    doctorName: 'Dr. Elena Rostova, MD',
    specialty: 'Cardiology',
    clinic: 'Heart & Vascular Care Center',
    scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    durationMinutes: 30,
    status: 'confirmed',
    reason: 'Annual blood pressure & cardiovascular check-in',
    meetingUrl: '#phase-1-telehealth-preview',
    isDemo: true,
  },
  {
    id: 'demo-appt-2',
    doctorName: 'Dr. Marcus Vance, MD',
    specialty: 'Internal Medicine',
    clinic: 'Metro Primary Health Clinic',
    scheduledAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
    durationMinutes: 30,
    status: 'scheduled',
    reason: 'Lab results review and wellness follow-up',
    isDemo: true,
  },
  {
    id: 'demo-appt-3',
    doctorName: 'Dr. Priya Nair, MD',
    specialty: 'Dermatology',
    clinic: 'ClearSkin Medical Associates',
    scheduledAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
    durationMinutes: 20,
    status: 'completed',
    reason: 'Seasonal skin irritation consultation',
    isDemo: true,
  },
];

export interface AiPreviewSample {
  id: string;
  prompt: string;
  response: string;
  suggestedSpecialty: string;
}

export const AI_PREVIEW_SAMPLES: AiPreviewSample[] = [
  {
    id: 'headache',
    prompt: 'I have had mild tension headaches for 2 days. What should I prepare before seeing a doctor?',
    response:
      'Phase 1 Informational Preview: Note when the headaches started, hydration/sleep patterns, screen time, and any over-the-counter relief you tried. Seek urgent medical care if you experience sudden severe pain, fever, stiff neck, or vision changes.',
    suggestedSpecialty: 'Internal Medicine',
  },
  {
    id: 'bp',
    prompt: 'How do I prepare for a cardiology blood pressure follow-up?',
    response:
      'Phase 1 Informational Preview: Bring a 7-day log of morning and evening blood pressure readings, a list of current medications/supplements, and questions about diet or exercise targets.',
    suggestedSpecialty: 'Cardiology',
  },
  {
    id: 'rash',
    prompt: 'What photos or notes help a dermatologist during a virtual visit?',
    response:
      'Phase 1 Informational Preview: Take clear, well-lit photos of the affected area, note when it first appeared, and list any new skincare products, detergents, or medications.',
    suggestedSpecialty: 'Dermatology',
  },
];

export interface VerifiedDoctorCard {
  id: string;
  name: string;
  avatarUrl?: string | null;
  specialty: string;
  medicalDegree?: string | null;
  university?: string | null;
  graduationYear?: number | null;
  clinic: string;
  clinicAddress?: string | null;
  experienceYears: number;
  consultationFee: number;
  bio: string;
  verificationStatus: Doctor['verification_status'];
  isAcceptingPatients: boolean;
}

export function mapVerifiedDoctorToCard(doc: Doctor): VerifiedDoctorCard {
  const rawName = doc.profile?.full_name?.trim() || 'Verified Specialist';
  const displayName = rawName.toLowerCase().startsWith('dr.')
    ? rawName
    : `Dr. ${rawName}`;

  return {
    id: doc.id,
    name: displayName,
    avatarUrl: doc.profile?.avatar_url ?? null,
    specialty: doc.specialty,
    medicalDegree: doc.medical_degree ?? null,
    university: doc.university ?? null,
    graduationYear: doc.graduation_year ?? null,
    clinic: doc.clinic_name || 'MediConnect Partner Clinic',
    clinicAddress: doc.clinic_address ?? null,
    experienceYears: doc.years_experience,
    consultationFee: doc.consultation_fee ?? 100,
    bio: doc.bio || 'Verified MediConnect AI specialist.',
    verificationStatus: doc.verification_status,
    isAcceptingPatients: doc.is_accepting_patients,
  };
}
