'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CalendarCheck,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import {
  Alert,
  AuthCard,
  Badge,
  Button,
  Input,
  PortalNavbar,
} from '@mediconnect/shared-ui';
import { isNonEmpty, isSupabaseConfigured, isValidEmail } from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getCurrentProfile,
  getDoctorByProfileId,
  signIn,
} from '@mediconnect/supabase';
import { GoogleButton } from '@/components/GoogleButton';

export interface DoctorLoginViewProps {
  mode?: 'landing' | 'login';
}

export function DoctorLoginView({ mode = 'landing' }: DoctorLoginViewProps) {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<{
    email?: string;
    password?: string;
  }>({});

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const nextErrors: { email?: string; password?: string } = {};
    if (!isValidEmail(email)) {
      nextErrors.email = 'Please enter a valid clinical or institutional email.';
    }
    if (!isNonEmpty(password)) {
      nextErrors.password = 'Password is required.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Live authentication is disabled.',
      );
      return;
    }

    setLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      const authResult = await signIn(client, { email, password });

      if (authResult.error || !authResult.data) {
        setError(authResult.error ?? 'Unable to sign in.');
        return;
      }

      const profileResult = await getCurrentProfile(client);
      if (profileResult.error) {
        setError(profileResult.error);
        return;
      }

      if (profileResult.data && profileResult.data.role !== 'doctor') {
        setError(
          `This account is registered with the "${profileResult.data.role}" role. Please use the Doctor Portal with a practitioner account.`,
        );
        return;
      }

      const doctorResult = await getDoctorByProfileId(
        client,
        authResult.data.userId,
      );

      if (doctorResult.data?.verification_status === 'approved') {
        router.push('/dashboard');
      } else {
        router.push('/verification-pending');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PortalNavbar
        portal="doctor"
        brandHref="/"
        navLinks={[
          { label: 'Doctor Sign In', href: '/', active: mode === 'landing' || mode === 'login' },
          { label: 'Apply / Register', href: '/register' },
          { label: 'Verification Status', href: '/verification-pending' },
          { label: 'Dashboard', href: '/dashboard' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/register">
              <Button variant="primary" size="sm" portal="doctor">
                Apply as a Doctor
              </Button>
            </Link>
          </div>
        }
      />

      <main className="flex-1 bg-gradient-to-b from-emerald-50/50 via-white to-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Clinical Welcome Column */}
            <section className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
                <Stethoscope className="h-3.5 w-3.5 text-emerald-600" />
                MediConnect AI · Clinical Practitioner Portal
              </div>

              <div className="space-y-4">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.65rem] lg:leading-tight">
                  Verified clinical care,{' '}
                  <span className="text-emerald-600">streamlined</span> for
                  modern practitioners.
                </h1>
                <p className="text-base leading-relaxed text-slate-600 sm:text-lg max-w-xl">
                  Access your verified clinician workspace to manage patient
                  appointments, track credentialing reviews, and coordinate
                  consultations securely.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-2.5 text-emerald-700 font-semibold text-sm">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    Credential Verification
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Encrypted document submission for medical licenses and board
                    certifications with real-time review tracking.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-2.5 text-emerald-700 font-semibold text-sm">
                    <CalendarCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    Appointment Triage
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Approve, reschedule, and review upcoming patient
                    consultations from a unified clinical dashboard.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/register">
                  <Button
                    variant="outline"
                    portal="doctor"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    New Practitioner Registration
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button variant="ghost" portal="doctor">
                    Preview Clinical Dashboard
                  </Button>
                </Link>
              </div>
            </section>

            {/* Doctor Login Form Column */}
            <section className="lg:col-span-6 flex justify-center lg:justify-end">
              <div className="w-full max-w-md">
                <AuthCard
                  portal="doctor"
                  title={
                    mode === 'login'
                      ? 'Doctor Portal Sign In'
                      : 'Clinician Sign In'
                  }
                  subtitle="Sign in with your registered practitioner credentials."
                  brandHref="/"
                  maxWidth="md"
                  notice={
                    !configured ? (
                      <Alert
                        variant="warning"
                        title="Supabase Not Configured"
                      >
                        Authentication requires{' '}
                        <code className="font-mono text-xs">
                          NEXT_PUBLIC_SUPABASE_URL
                        </code>{' '}
                        and{' '}
                        <code className="font-mono text-xs">
                          NEXT_PUBLIC_SUPABASE_ANON_KEY
                        </code>
                        . Live sign-in is disabled; you can still inspect{' '}
                        <Link
                          href="/verification-pending"
                          className="font-semibold underline hover:text-amber-900"
                        >
                          Verification Status
                        </Link>{' '}
                        or the{' '}
                        <Link
                          href="/dashboard"
                          className="font-semibold underline hover:text-amber-900"
                        >
                          Demo Dashboard
                        </Link>
                        .
                      </Alert>
                    ) : null
                  }
                  footer={
                    <div className="space-y-3 text-center text-sm text-slate-600">
                      <p>
                        Not credentialed yet?{' '}
                        <Link
                          href="/register"
                          className="font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
                        >
                          Submit Doctor Application
                        </Link>
                      </p>
                      <div className="flex items-center justify-center gap-3 text-xs text-slate-500">
                        <Link
                          href="/verification-pending"
                          className="hover:text-emerald-700 hover:underline"
                        >
                          Check Verification Status
                        </Link>
                        <span>·</span>
                        <Link
                          href="/dashboard"
                          className="hover:text-emerald-700 hover:underline"
                        >
                          Dashboard
                        </Link>
                      </div>
                    </div>
                  }
                >
                  <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    {error && (
                      <Alert
                        variant="error"
                        title="Sign In Failed"
                        onDismiss={() => setError(null)}
                      >
                        {error}
                      </Alert>
                    )}

                    <Input
                      id="doctor-email"
                      type="email"
                      label="Clinical Email"
                      placeholder="dr.patel@hospital.org"
                      autoComplete="email"
                      portal="doctor"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      error={fieldErrors.email}
                      leftIcon={<Mail className="h-4 w-4" />}
                      required
                    />

                    <Input
                      id="doctor-password"
                      type="password"
                      label="Password"
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      portal="doctor"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      error={fieldErrors.password}
                      leftIcon={<Lock className="h-4 w-4" />}
                      required
                    />

                    <div className="flex justify-end -mt-2">
                      <Link
                        href="/forgot-password"
                        className="text-xs font-medium text-emerald-600 hover:text-emerald-700 hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      portal="doctor"
                      size="lg"
                      fullWidth
                      loading={loading}
                      disabled={!configured}
                    >
                      {configured
                        ? 'Sign In to Doctor Portal'
                        : 'Sign In Unavailable (Unconfigured)'}
                    </Button>

                    <div className="relative py-1">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-slate-200" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-white px-2 text-slate-400">
                          or
                        </span>
                      </div>
                    </div>

                    <GoogleButton
                      disabled={!configured}
                      onError={(msg) => setError(msg)}
                    />
                  </form>
                </AuthCard>
              </div>
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Badge variant="success" size="sm" dot>
              Doctor Portal · Port 3101
            </Badge>
            <span>MediConnect AI Clinical Network</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/register" className="hover:text-emerald-700">
              Credentialing
            </Link>
            <Link href="/verification-pending" className="hover:text-emerald-700">
              Verification Tracker
            </Link>
            <Link href="/dashboard" className="hover:text-emerald-700">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
