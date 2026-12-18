'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  FileBadge,
  FileText,
  Lock,
  Mail,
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
import {
  isNonEmpty,
  isSupabaseConfigured,
  isValidEmail,
  isValidLicenseNumber,
  isValidPassword,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  createDoctorWithApplication,
  signUp,
  uploadDoctorDocument,
  upsertProfile,
} from '@mediconnect/supabase';
import { GoogleButton } from '@/components/GoogleButton';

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

interface SelectedDoc {
  file: File;
}

export default function DoctorRegisterPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [specialty, setSpecialty] = React.useState('Internal Medicine');
  const [licenseNumber, setLicenseNumber] = React.useState('');
  const [yearsExperience, setYearsExperience] = React.useState('5');
  const [clinicName, setClinicName] = React.useState('');
  const [bio, setBio] = React.useState('');

  const [licenseDoc, setLicenseDoc] = React.useState<SelectedDoc | null>(null);
  const [boardDoc, setBoardDoc] = React.useState<SelectedDoc | null>(null);

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null,
  );
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {},
  );

  function validateForm(): boolean {
    const next: Record<string, string> = {};

    if (!isNonEmpty(fullName)) {
      next.fullName = 'Full legal name is required.';
    }
    if (!isValidEmail(email)) {
      next.email = 'Please provide a valid email address.';
    }
    const pwCheck = isValidPassword(password);
    if (!pwCheck.valid) {
      next.password = pwCheck.message ?? 'Password must be at least 8 characters.';
    }
    if (!isNonEmpty(specialty)) {
      next.specialty = 'Medical specialty is required.';
    }
    if (!isValidLicenseNumber(licenseNumber)) {
      next.licenseNumber =
        'Enter a valid medical license number (5–32 alphanumeric characters).';
    }
    const parsedYears = Number(yearsExperience);
    if (
      !Number.isFinite(parsedYears) ||
      parsedYears < 0 ||
      parsedYears > 70
    ) {
      next.yearsExperience = 'Enter years of experience between 0 and 70.';
    }
    if (!isNonEmpty(clinicName)) {
      next.clinicName = 'Clinic or hospital affiliation is required.';
    }
    if (!licenseDoc) {
      next.licenseDoc = 'Please attach your Medical License document.';
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!validateForm()) return;

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Live registration and private document upload are disabled.',
      );
      return;
    }

    setLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      const signUpRes = await signUp(client, {
        email,
        password,
        fullName,
        role: 'doctor',
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      });

      if (signUpRes.error || !signUpRes.data) {
        setError(signUpRes.error ?? 'Failed to create practitioner account.');
        return;
      }

      const { userId, needsEmailConfirmation } = signUpRes.data;

      if (needsEmailConfirmation) {
        setSuccessMessage(
          'Account created! Please confirm your email address via the verification link sent to your inbox, then sign in to complete credential upload and track your verification status.',
        );
        return;
      }

      const profileRes = await upsertProfile(client, {
        id: userId,
        email: email.trim(),
        full_name: fullName.trim(),
        role: 'doctor',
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
        bio: bio.trim() || null,
      });

      if (appRes.error || !appRes.data) {
        setError(appRes.error ?? 'Failed to submit doctor application.');
        return;
      }

      const { doctor, application } = appRes.data;

      if (licenseDoc) {
        const uploadLicense = await uploadDoctorDocument(client, {
          profileId: userId,
          doctorId: doctor.id,
          applicationId: application.id,
          documentType: 'medical_license',
          file: licenseDoc.file,
        });
        if (uploadLicense.error) {
          setError(
            `Application created, but medical license upload failed: ${uploadLicense.error}`,
          );
          return;
        }
      }

      if (boardDoc) {
        const uploadBoard = await uploadDoctorDocument(client, {
          profileId: userId,
          doctorId: doctor.id,
          applicationId: application.id,
          documentType: 'board_certification',
          file: boardDoc.file,
        });
        if (uploadBoard.error) {
          setError(
            `Application created, but board certification upload failed: ${uploadBoard.error}`,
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
              Practitioner Onboarding
            </Badge>
            <span className="text-xs text-slate-500">
              Private Encrypted Storage (`doctor-documents`)
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Doctor Registration &amp; Credential Submission
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Complete your clinical profile and upload your medical license and
            board certification. Applications are reviewed by MediConnect AI
            administrators before patient consultations are enabled.
          </p>
        </div>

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
                to enable real account creation,{' '}
                <code className="font-mono text-xs">doctor_applications</code>{' '}
                submission, and private{' '}
                <code className="font-mono text-xs">doctor-documents</code>{' '}
                storage uploads.
              </p>
              <p className="text-xs">
                You can still preview the{' '}
                <Link
                  href="/verification-pending"
                  className="font-semibold underline"
                >
                  Verification Status Tracker
                </Link>{' '}
                or{' '}
                <Link href="/dashboard" className="font-semibold underline">
                  Doctor Dashboard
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
          <Alert variant="success" title="Application Account Created" className="mb-6">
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

        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Quick Sign-In with Google
              </p>
              <p className="text-xs text-slate-500">
                Authenticate your practitioner account with Google, then complete credentialing.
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

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* Section 1: Account & Personal Details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-emerald-600" />
                1. Practitioner Account Details
              </CardTitle>
              <CardDescription>
                Used to authenticate into the MediConnect AI Doctor Portal.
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
                required
              />
              <div className="sm:col-span-2">
                <Input
                  id="password"
                  type="password"
                  label="Password"
                  placeholder="Minimum 8 characters with letters and numbers"
                  portal="doctor"
                  leftIcon={<Lock className="h-4 w-4" />}
                  helperText="At least 8 characters, including uppercase/lowercase letters and a number."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={fieldErrors.password}
                  required
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Clinical Credentials */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Stethoscope className="h-5 w-5 text-emerald-600" />
                2. Medical Credentials &amp; Practice
              </CardTitle>
              <CardDescription>
                Recorded in <code className="font-mono text-xs">doctors</code>{' '}
                and <code className="font-mono text-xs">doctor_applications</code>{' '}
                for admin credential verification.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                id="specialty"
                label="Medical Specialty"
                portal="doctor"
                options={SPECIALTY_OPTIONS}
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                error={fieldErrors.specialty}
                required
              />
              <Input
                id="license-number"
                label="Medical License Number"
                placeholder="MD-849201-CA"
                portal="doctor"
                leftIcon={<FileBadge className="h-4 w-4" />}
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                error={fieldErrors.licenseNumber}
                required
              />
              <Input
                id="years-experience"
                type="number"
                min={0}
                max={70}
                label="Years of Clinical Experience"
                portal="doctor"
                value={yearsExperience}
                onChange={(e) => setYearsExperience(e.target.value)}
                error={fieldErrors.yearsExperience}
                required
              />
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
              <div className="sm:col-span-2">
                <Textarea
                  id="bio"
                  label="Clinical Summary / Bio (Optional)"
                  placeholder="Brief overview of board certifications, subspecialties, and patient care focus..."
                  portal="doctor"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 3: Private Document Upload */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-emerald-600" />
                3. Verification Documents
              </CardTitle>
              <CardDescription>
                Uploaded directly to the private{' '}
                <code className="font-mono text-xs">doctor-documents</code>{' '}
                storage bucket. Only you and authorized administrators can
                access these files.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Medical License Upload */}
                <DocumentDropBox
                  id="medical-license-upload"
                  title="Medical License"
                  required
                  description="Active state or national medical license (PDF, PNG, JPG)"
                  selected={licenseDoc}
                  error={fieldErrors.licenseDoc}
                  onSelect={(file) => {
                    setLicenseDoc({ file });
                    setFieldErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.licenseDoc;
                      return copy;
                    });
                  }}
                  onClear={() => setLicenseDoc(null)}
                />

                {/* Board Certification Upload */}
                <DocumentDropBox
                  id="board-cert-upload"
                  title="Board Certification"
                  description="Specialty board certificate or fellowship diploma (PDF, PNG, JPG)"
                  selected={boardDoc}
                  onSelect={(file) => setBoardDoc({ file })}
                  onClear={() => setBoardDoc(null)}
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                <ShieldAlert className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Applicants cannot self-approve credentials. Once submitted,
                  your application status is set to{' '}
                  <strong>Pending</strong> until reviewed by a MediConnect AI
                  Administrator.
                </span>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
            <p className="text-xs text-slate-500">
              Already registered?{' '}
              <Link
                href="/login"
                className="font-semibold text-emerald-600 hover:underline"
              >
                Sign in to your account
              </Link>
            </p>
            <Button
              type="submit"
              variant="primary"
              portal="doctor"
              size="lg"
              loading={loading}
              disabled={!configured}
            >
              {configured
                ? 'Submit Application & Documents'
                : 'Submission Disabled (Supabase Unconfigured)'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

interface DocumentDropBoxProps {
  id: string;
  title: string;
  description: string;
  required?: boolean;
  selected: SelectedDoc | null;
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
              {selected.file.name}
            </p>
            <p className="text-[11px] text-slate-500">
              {(selected.file.size / 1024).toFixed(1)} KB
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
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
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
