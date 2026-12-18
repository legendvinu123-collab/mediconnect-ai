'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileBadge,
  FileText,
  GraduationCap,
  Lock,
  Mail,
  Phone,
  ShieldAlert,
  Stethoscope,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PortalNavbar,
  Select,
  Textarea,
} from '@mediconnect/shared-ui';
import type { DoctorDocumentType } from '@mediconnect/shared-types';
import {
  getDocumentTypeLabel,
  isNonEmpty,
  isSupabaseConfigured,
  isValidEmail,
  isValidLicenseNumber,
  isValidPassword,
  isValidPhone,
  validateDocumentFile,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  createDoctorWithApplication,
  getCurrentProfile,
  signUp,
  uploadDoctorDocument,
  upsertProfile,
} from '@mediconnect/supabase';
import { GoogleButton } from '@/components/GoogleButton';
import { ClinicLocationPicker } from '@/components/ClinicLocationPicker';

const SPECIALTY_OPTIONS = [
  { value: 'Internal Medicine', label: 'Internal Medicine' },
  { value: 'Cardiology', label: 'Cardiology' },
  { value: 'Dermatology', label: 'Dermatology' },
  { value: 'Endocrinology', label: 'Endocrinology' },
  { value: 'Family Medicine', label: 'Family Medicine' },
  { value: 'Neurology', label: 'Neurology' },
  { value: 'Obstetrics & Gynecology', label: 'Obstetrics & Gynecology' },
  { value: 'Oncology', label: 'Oncology' },
  { value: 'Orthopedics', label: 'Orthopedics' },
  { value: 'Pediatrics', label: 'Pediatrics' },
  { value: 'Psychiatry', label: 'Psychiatry' },
  { value: 'Pulmonology', label: 'Pulmonology' },
];

const STEPS = [
  { number: 1, title: 'Personal & Account', icon: User },
  { number: 2, title: 'Medical Credentials', icon: Stethoscope },
  { number: 3, title: 'Private Documents', icon: FileText },
  { number: 4, title: 'Review & Submit', icon: ClipboardCheck },
] as const;

interface DocumentSlotConfig {
  type: DoctorDocumentType;
  title: string;
  description: string;
  requiredForSubmit?: boolean;
}

const DOCUMENT_SLOTS: DocumentSlotConfig[] = [
  {
    type: 'medical_degree',
    title: 'Medical Degree Certificate',
    description: 'MBBS / MD / DO diploma or primary medical degree certificate.',
    requiredForSubmit: true,
  },
  {
    type: 'academic_document',
    title: 'Supporting Academic Documents',
    description: 'Transcripts, residency completion, or fellowship certificates.',
  },
  {
    type: 'medical_license',
    title: 'Medical Registration Certificate',
    description: 'Active State Medical Council or NMC registration certificate.',
    requiredForSubmit: true,
  },
  {
    type: 'government_id',
    title: 'Identity Verification Document',
    description: 'Government-issued photo ID (Passport, National ID, or Driver License).',
    requiredForSubmit: true,
  },
  {
    type: 'other',
    title: 'Additional Professional Documents',
    description: 'Board certification, malpractice insurance, or hospital privilege letter.',
  },
];

export default function DoctorRegisterPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [step, setStep] = React.useState<1 | 2 | 3 | 4>(1);
  const [signedInUserId, setSignedInUserId] = React.useState<string | null>(null);

  // Step 1: Personal & Account
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [dateOfBirth, setDateOfBirth] = React.useState('');

  // Step 2: Medical Credentials & Practice
  const [specialty, setSpecialty] = React.useState('Internal Medicine');
  const [medicalDegree, setMedicalDegree] = React.useState('');
  const [university, setUniversity] = React.useState('');
  const [graduationYear, setGraduationYear] = React.useState('2016');
  const [yearsExperience, setYearsExperience] = React.useState('5');
  const [licenseNumber, setLicenseNumber] = React.useState('');
  const [councilName, setCouncilName] = React.useState('');
  const [councilDetails, setCouncilDetails] = React.useState('');
  const [clinicName, setClinicName] = React.useState('');
  const [clinicAddress, setClinicAddress] = React.useState('');
  const [city, setCity] = React.useState('');
  const [locality, setLocality] = React.useState('');
  const [latitude, setLatitude] = React.useState<number | null>(null);
  const [longitude, setLongitude] = React.useState<number | null>(null);
  const [consultationFee, setConsultationFee] = React.useState('150');
  const [bio, setBio] = React.useState('');

  // Step 3: Documents
  const [selectedDocs, setSelectedDocs] = React.useState<
    Partial<Record<DoctorDocumentType, File>>
  >({});

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!configured) return;
    let active = true;
    async function loadSession() {
      const client = createBrowserSupabaseClient();
      const profileRes = await getCurrentProfile(client);
      if (!active || !profileRes.data) return;
      setSignedInUserId(profileRes.data.id);
      if (profileRes.data.full_name) setFullName(profileRes.data.full_name);
      if (profileRes.data.email) setEmail(profileRes.data.email);
      if (profileRes.data.phone) setPhone(profileRes.data.phone);
    }
    loadSession();
    return () => {
      active = false;
    };
  }, [configured]);

  function validateStep(targetStep: number, requireDocsForSubmit = false): boolean {
    const next: Record<string, string> = {};

    if (targetStep === 1) {
      if (!isNonEmpty(fullName)) {
        next.fullName = 'Full legal name is required.';
      }
      if (!isValidEmail(email)) {
        next.email = 'Please provide a valid email address.';
      }
      if (!signedInUserId) {
        const pwCheck = isValidPassword(password);
        if (!pwCheck.valid) {
          next.password =
            pwCheck.message ?? 'Password must be at least 8 characters.';
        }
      }
      if (isNonEmpty(phone) && !isValidPhone(phone)) {
        next.phone = 'Please enter a valid phone number.';
      }
    }

    if (targetStep === 2) {
      if (!isNonEmpty(specialty)) {
        next.specialty = 'Medical specialization is required.';
      }
      if (!isNonEmpty(medicalDegree)) {
        next.medicalDegree = 'Medical degree (e.g., MBBS, MD, DO) is required.';
      }
      if (!isNonEmpty(university)) {
        next.university = 'University or medical college is required.';
      }
      const grad = Number(graduationYear);
      const currentYear = new Date().getFullYear();
      if (!Number.isInteger(grad) || grad < 1950 || grad > currentYear) {
        next.graduationYear = `Enter a graduation year between 1950 and ${currentYear}.`;
      }
      const exp = Number(yearsExperience);
      if (!Number.isFinite(exp) || exp < 0 || exp > 70) {
        next.yearsExperience = 'Enter years of experience between 0 and 70.';
      }
      if (!isValidLicenseNumber(licenseNumber)) {
        next.licenseNumber =
          'Enter a valid medical registration number (4–64 characters).';
      }
      if (!isNonEmpty(councilName)) {
        next.councilName = 'State Medical Council or NMC name is required.';
      }
      if (!isNonEmpty(clinicName)) {
        next.clinicName = 'Clinic or hospital name is required.';
      }
      if (isNonEmpty(consultationFee)) {
        const fee = Number(consultationFee);
        if (!Number.isFinite(fee) || fee < 0) {
          next.consultationFee = 'Consultation fee must be a positive number.';
        }
      }
    }

    if (targetStep === 3 && requireDocsForSubmit) {
      for (const slot of DOCUMENT_SLOTS) {
        if (slot.requiredForSubmit && !selectedDocs[slot.type]) {
          next[`doc_${slot.type}`] = `${slot.title} is required to submit.`;
        }
      }
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleNextStep() {
    setError(null);
    if (!validateStep(step, false)) return;
    setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
  }

  function handlePrevStep() {
    setError(null);
    setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev));
  }

  function handleSelectFile(docType: DoctorDocumentType, file: File) {
    const check = validateDocumentFile(file);
    if (!check.valid) {
      setFieldErrors((prev) => ({
        ...prev,
        [`doc_${docType}`]: check.error ?? 'Invalid document file.',
      }));
      return;
    }

    setSelectedDocs((prev) => ({ ...prev, [docType]: file }));
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy[`doc_${docType}`];
      return copy;
    });
  }

  async function handleSaveOrSubmit(targetStatus: 'draft' | 'pending') {
    setError(null);
    setSuccessMessage(null);

    if (!validateStep(1, false)) {
      setStep(1);
      return;
    }
    if (!validateStep(2, false)) {
      setStep(2);
      return;
    }
    if (targetStatus === 'pending' && !validateStep(3, true)) {
      setStep(3);
      return;
    }

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Live registration and private document upload are disabled.',
      );
      return;
    }

    setLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      let userId = signedInUserId;

      if (!userId) {
        const signUpRes = await signUp(client, {
          email,
          password,
          fullName,
          role: 'doctor',
          phone: phone.trim() || undefined,
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        });

        if (signUpRes.error || !signUpRes.data) {
          setError(signUpRes.error ?? 'Failed to create practitioner account.');
          return;
        }

        userId = signUpRes.data.userId;

        if (signUpRes.data.needsEmailConfirmation) {
          setSuccessMessage(
            'Account created! Please confirm your email address via the verification link sent to your inbox, then sign in to complete credential upload and submit your application.',
          );
          return;
        }
      }

      const profileRes = await upsertProfile(client, {
        id: userId,
        email: email.trim(),
        full_name: fullName.trim(),
        role: 'doctor',
        phone: phone.trim() || null,
      });

      if (profileRes.error) {
        setError(profileRes.error);
        return;
      }

      const appRes = await createDoctorWithApplication(client, {
        profile_id: userId,
        specialty: specialty.trim(),
        license_number: licenseNumber.trim().toUpperCase(),
        years_experience: Number(yearsExperience),
        clinic_name: clinicName.trim(),
        phone: phone.trim() || null,
        date_of_birth: dateOfBirth || null,
        medical_degree: medicalDegree.trim(),
        university: university.trim(),
        graduation_year: Number(graduationYear),
        council_name: councilName.trim(),
        council_registration_details: councilDetails.trim() || null,
        clinic_address: clinicAddress.trim() || null,
        city: city.trim() || null,
        locality: locality.trim() || null,
        latitude,
        longitude,
        consultation_fee: isNonEmpty(consultationFee)
          ? Number(consultationFee)
          : null,
        bio: bio.trim() || null,
        status: targetStatus,
      });

      if (appRes.error || !appRes.data) {
        setError(appRes.error ?? 'Failed to save doctor application.');
        return;
      }

      const { doctor, application } = appRes.data;

      for (const slot of DOCUMENT_SLOTS) {
        const file = selectedDocs[slot.type];
        if (!file) continue;
        const uploadRes = await uploadDoctorDocument(client, {
          profileId: userId,
          doctorId: doctor.id,
          applicationId: application.id,
          documentType: slot.type,
          file,
        });
        if (uploadRes.error) {
          setError(
            `Application saved, but ${slot.title} upload failed: ${uploadRes.error}`,
          );
          return;
        }
      }

      router.push('/verification-pending');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70">
      <PortalNavbar
        portal="doctor"
        brandHref="/"
        navLinks={[
          { label: 'Doctor Sign In', href: '/' },
          { label: 'Apply / Register', href: '/register', active: true },
          { label: 'Verification Status', href: '/verification-pending' },
          { label: 'Dashboard', href: '/dashboard' },
        ]}
        actions={
          <Link href="/login">
            <Button variant="outline" size="sm" portal="doctor">
              Sign In
            </Button>
          </Link>
        }
      />

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="mb-6 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success" dot>
              Phase 3 Credentialing
            </Badge>
            <span className="text-xs text-slate-500">
              Private Encrypted Storage (`doctor-documents`)
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Doctor Registration &amp; Verification Application
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Complete your personal details, medical credentials, and private
            document uploads. You can save a draft at any time or submit for
            official administrator review.
          </p>
        </div>

        {/* Multi-step Indicator */}
        <nav aria-label="Application steps" className="mb-6">
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const isCurrent = step === s.number;
              const isDone = step > s.number;
              return (
                <li key={s.number}>
                  <button
                    type="button"
                    onClick={() => {
                      if (s.number < step || validateStep(step, false)) {
                        setStep(s.number as 1 | 2 | 3 | 4);
                      }
                    }}
                    className={`w-full flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                        : isDone
                          ? 'border-emerald-200 bg-white text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        isCurrent
                          ? 'bg-emerald-600 text-white'
                          : isDone
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Icon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium uppercase tracking-wide opacity-75">
                        Step {s.number}
                      </p>
                      <p className="truncate text-xs font-semibold">{s.title}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {!configured && (
          <Alert
            variant="warning"
            title="Supabase Not Configured — Live Registration Disabled"
            className="mb-6"
          >
            <div className="space-y-1">
              <p>
                Set <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
                and{' '}
                <code className="font-mono text-xs">
                  NEXT_PUBLIC_SUPABASE_ANON_KEY
                </code>{' '}
                to enable live registration, draft saving, and private{' '}
                <code className="font-mono text-xs">doctor-documents</code>{' '}
                uploads.
              </p>
              <p className="text-xs">
                You can still step through the form or preview the{' '}
                <Link
                  href="/verification-pending"
                  className="font-semibold underline"
                >
                  Verification Status Tracker
                </Link>
                .
              </p>
            </div>
          </Alert>
        )}

        {error && (
          <Alert
            variant="error"
            title="Submission Error"
            onDismiss={() => setError(null)}
            className="mb-6"
          >
            {error}
          </Alert>
        )}

        {successMessage && (
          <Alert
            variant="success"
            title="Application Account Created"
            className="mb-6"
          >
            <div className="space-y-2">
              <p>{successMessage}</p>
              <Link href="/login">
                <Button variant="primary" size="sm" portal="doctor">
                  Go to Sign In
                </Button>
              </Link>
            </div>
          </Alert>
        )}

        {!signedInUserId && step === 1 && (
          <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Quick Sign-In with Google
                </p>
                <p className="text-xs text-slate-500">
                  Authenticate your practitioner account with Google, then
                  complete credentialing.
                </p>
              </div>
              <div className="sm:w-64 shrink-0">
                <GoogleButton
                  disabled={!configured}
                  onError={(msg) => setError(msg)}
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 1: Personal & Account Details */}
        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-emerald-600" />
                Step 1: Personal &amp; Account Details
              </CardTitle>
              <CardDescription>
                {signedInUserId
                  ? 'Signed in. Confirm your practitioner contact details below.'
                  : 'Create your MediConnect AI Doctor Portal login and contact details.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="full-name"
                label="Full Name (with title)"
                placeholder="Dr. Elena Vance, MD"
                portal="doctor"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                error={fieldErrors.fullName}
                required
              />
              <Input
                id="email"
                type="email"
                label="Clinical Email Address"
                placeholder="elena.vance@clinic.org"
                portal="doctor"
                leftIcon={<Mail className="h-4 w-4" />}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
                disabled={Boolean(signedInUserId)}
                required
              />
              {!signedInUserId && (
                <div className="sm:col-span-2">
                  <Input
                    id="password"
                    type="password"
                    label="Password"
                    placeholder="Minimum 8 characters"
                    portal="doctor"
                    leftIcon={<Lock className="h-4 w-4" />}
                    helperText="At least 8 characters."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={fieldErrors.password}
                    required
                  />
                </div>
              )}
              <Input
                id="phone"
                type="tel"
                label="Phone Number"
                placeholder="+1 (555) 234-5678"
                portal="doctor"
                leftIcon={<Phone className="h-4 w-4" />}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={fieldErrors.phone}
              />
              <Input
                id="dob"
                type="date"
                label="Date of Birth"
                portal="doctor"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
              />
            </CardContent>
          </Card>
        )}

        {/* Step 2: Medical Credentials & Practice */}
        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Stethoscope className="h-5 w-5 text-emerald-600" />
                Step 2: Medical Credentials &amp; Practice
              </CardTitle>
              <CardDescription>
                Verified against official State Medical Council / NMC registries
                by MediConnect AI administrators.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                id="specialty"
                label="Medical Specialization"
                portal="doctor"
                options={SPECIALTY_OPTIONS}
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                error={fieldErrors.specialty}
                required
              />
              <Input
                id="medical-degree"
                label="Medical Degree"
                placeholder="MBBS, MD (Internal Medicine)"
                portal="doctor"
                leftIcon={<GraduationCap className="h-4 w-4" />}
                value={medicalDegree}
                onChange={(e) => setMedicalDegree(e.target.value)}
                error={fieldErrors.medicalDegree}
                required
              />
              <Input
                id="university"
                label="University / Medical College"
                placeholder="Johns Hopkins University School of Medicine"
                portal="doctor"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                error={fieldErrors.university}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  id="graduation-year"
                  type="number"
                  min={1950}
                  max={new Date().getFullYear()}
                  label="Graduation Year"
                  portal="doctor"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                  error={fieldErrors.graduationYear}
                  required
                />
                <Input
                  id="years-experience"
                  type="number"
                  min={0}
                  max={70}
                  label="Years Exp."
                  portal="doctor"
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  error={fieldErrors.yearsExperience}
                  required
                />
              </div>
              <Input
                id="license-number"
                label="Medical Registration Number"
                placeholder="MD-849201-CA"
                portal="doctor"
                leftIcon={<FileBadge className="h-4 w-4" />}
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                error={fieldErrors.licenseNumber}
                required
              />
              <Input
                id="council-name"
                label="State Medical Council / NMC"
                placeholder="Medical Board of California / NMC"
                portal="doctor"
                value={councilName}
                onChange={(e) => setCouncilName(e.target.value)}
                error={fieldErrors.councilName}
                required
              />
              <div className="sm:col-span-2">
                <Input
                  id="council-details"
                  label="Council / NMC Registration Details (Optional)"
                  placeholder="Registry year, state chapter, or renewal reference"
                  portal="doctor"
                  value={councilDetails}
                  onChange={(e) => setCouncilDetails(e.target.value)}
                />
              </div>
              <Input
                id="clinic-name"
                label="Primary Clinic / Hospital Name"
                placeholder="Mercy General Clinical Center"
                portal="doctor"
                leftIcon={<Building2 className="h-4 w-4" />}
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                error={fieldErrors.clinicName}
                required
              />
              <Input
                id="consultation-fee"
                type="number"
                min={0}
                label="Consultation Fee (USD)"
                placeholder="150"
                portal="doctor"
                value={consultationFee}
                onChange={(e) => setConsultationFee(e.target.value)}
                error={fieldErrors.consultationFee}
              />
              <div className="sm:col-span-2">
                <Input
                  id="clinic-address"
                  label="Clinic / Hospital Address"
                  placeholder="450 Clinical Plaza, Suite 300"
                  portal="doctor"
                  value={clinicAddress}
                  onChange={(e) => setClinicAddress(e.target.value)}
                />
              </div>
              <Input
                id="clinic-city"
                label="City"
                placeholder="San Francisco"
                portal="doctor"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <Input
                id="clinic-locality"
                label="Locality / Neighborhood"
                placeholder="Mission District"
                portal="doctor"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
              />
              <div className="sm:col-span-2">
                <ClinicLocationPicker
                  clinicName={clinicName}
                  clinicAddress={clinicAddress}
                  city={city}
                  locality={locality}
                  latitude={latitude}
                  longitude={longitude}
                  onCoordinatesChange={(lat, lon) => {
                    setLatitude(lat);
                    setLongitude(lon);
                  }}
                  onAddressFieldsDetected={(detectedCity, detectedLocality) => {
                    if (detectedCity && !city.trim()) setCity(detectedCity);
                    if (detectedLocality && !locality.trim()) {
                      setLocality(detectedLocality);
                    }
                  }}
                />
              </div>
              <div className="sm:col-span-2">
                <Textarea
                  id="bio"
                  label="Professional Biography"
                  placeholder="Board certifications, clinical focus, languages spoken, and care philosophy..."
                  portal="doctor"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Private Document Upload */}
        {step === 3 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-emerald-600" />
                Step 3: Private Verification Documents
              </CardTitle>
              <CardDescription>
                Accepted formats: PDF, PNG, JPG, JPEG, WEBP (max 10 MB per
                file). Stored privately in{' '}
                <code className="font-mono text-xs">doctor-documents</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {DOCUMENT_SLOTS.map((slot) => (
                  <DocumentDropBox
                    key={slot.type}
                    id={`upload-${slot.type}`}
                    title={slot.title}
                    description={slot.description}
                    required={slot.requiredForSubmit}
                    selected={selectedDocs[slot.type] ?? null}
                    error={fieldErrors[`doc_${slot.type}`]}
                    onSelect={(file) => handleSelectFile(slot.type, file)}
                    onClear={() => {
                      setSelectedDocs((prev) => {
                        const copy = { ...prev };
                        delete copy[slot.type];
                        return copy;
                      });
                    }}
                  />
                ))}
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                <ShieldAlert className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Documents are accessed exclusively via short-lived signed URLs
                  by authorized MediConnect AI administrators. Applicants cannot
                  self-approve credentials.
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: Review & Submit */}
        {step === 4 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-emerald-600" />
                Step 4: Review &amp; Submit Application
              </CardTitle>
              <CardDescription>
                Verify all details before saving as a draft or submitting for
                administrator verification.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Personal &amp; Account
                  </p>
                  <p className="font-semibold text-slate-900">{fullName}</p>
                  <p className="text-xs text-slate-600">{email}</p>
                  {phone && <p className="text-xs text-slate-600">{phone}</p>}
                  {dateOfBirth && (
                    <p className="text-xs text-slate-500">DOB: {dateOfBirth}</p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Credentials &amp; Practice
                  </p>
                  <p className="font-semibold text-slate-900">
                    {specialty} · {medicalDegree}
                  </p>
                  <p className="text-xs text-slate-600">
                    {university} ({graduationYear}) · {yearsExperience} yrs exp.
                  </p>
                  <p className="text-xs font-mono text-slate-700">
                    Reg: {licenseNumber.toUpperCase()} ({councilName})
                  </p>
                  <p className="text-xs text-slate-600">
                    {clinicName}
                    {clinicAddress ? ` — ${clinicAddress}` : ''}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Attached Verification Documents
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DOCUMENT_SLOTS.map((slot) => {
                    const file = selectedDocs[slot.type];
                    return (
                      <div
                        key={slot.type}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-slate-700">
                          {getDocumentTypeLabel(slot.type)}
                        </span>
                        {file ? (
                          <Badge variant="success" size="sm">
                            {file.name}
                          </Badge>
                        ) : (
                          <Badge
                            variant={slot.requiredForSubmit ? 'warning' : 'default'}
                            size="sm"
                          >
                            {slot.requiredForSubmit ? 'Required to submit' : 'Optional'}
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Navigation Footer */}
        <div className="mt-6 flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
          <div className="flex items-center gap-3">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                portal="doctor"
                onClick={handlePrevStep}
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                Previous
              </Button>
            ) : (
              <p className="text-xs text-slate-500">
                Already registered?{' '}
                <Link
                  href="/login"
                  className="font-semibold text-emerald-600 hover:underline"
                >
                  Sign in
                </Link>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {step < 4 ? (
              <Button
                type="button"
                variant="primary"
                portal="doctor"
                onClick={handleNextStep}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Continue
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  portal="doctor"
                  loading={loading}
                  disabled={!configured}
                  onClick={() => handleSaveOrSubmit('draft')}
                >
                  Save as Draft
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  portal="doctor"
                  size="lg"
                  loading={loading}
                  disabled={!configured}
                  onClick={() => handleSaveOrSubmit('pending')}
                >
                  {configured
                    ? 'Submit Application'
                    : 'Submission Disabled (Unconfigured)'}
                </Button>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

interface DocumentDropBoxProps {
  id: string;
  title: string;
  description: string;
  required?: boolean;
  selected: File | null;
  error?: string;
  onSelect: (file: File) => void;
  onClear: () => void;
}

function DocumentDropBox({
  id,
  title,
  description,
  required,
  selected,
  error,
  onSelect,
  onClear,
}: DocumentDropBoxProps) {
  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        error
          ? 'border-red-300 bg-red-50/40'
          : selected
            ? 'border-emerald-300 bg-emerald-50/40'
            : 'border-dashed border-slate-300 bg-white hover:border-emerald-400'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {title}
            {required && <span className="ml-1 text-red-500">*</span>}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
        {selected && (
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
        )}
      </div>

      {selected ? (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-900">
              {selected.name}
            </p>
            <p className="text-[11px] text-slate-500">
              {(selected.size / 1024).toFixed(1)} KB
            </p>
          </div>
          <button
            type="button"
            onClick={onClear}
            aria-label={`Remove ${title}`}
            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <label
          htmlFor={id}
          className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-colors"
        >
          <Upload className="h-3.5 w-3.5" />
          Choose File
          <input
            id={id}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onSelect(file);
            }}
          />
        </label>
      )}

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
