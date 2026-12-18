'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Calendar, Lock, Mail, Phone, User } from 'lucide-react';
import { Alert, AuthCard, Button, Input } from '@mediconnect/shared-ui';
import {
  isNonEmpty,
  isSupabaseConfigured,
  isValidEmail,
  isValidPassword,
  isValidPhone,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  signInWithGoogle,
  signUp,
  upsertPatientProfile,
  upsertProfile,
} from '@mediconnect/supabase';

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function PatientRegisterPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [dateOfBirth, setDateOfBirth] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  async function handleGoogleSignUp() {
    setError(null);
    setSuccessMessage(null);
    if (!configured) {
      setError(
        'Supabase is not configured in this environment. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to continue with Google.'
      );
      return;
    }

    setGoogleLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      const res = await signInWithGoogle(client, {
        redirectTo: `${window.location.origin}/auth/callback`,
      });
      if (res.error || !res.data?.url) {
        setError(res.error ?? 'Unable to start Google sign-up.');
        return;
      }
      window.location.assign(res.data.url);
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!isNonEmpty(fullName)) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    const passwordCheck = isValidPassword(password);
    if (!passwordCheck.valid) {
      setError(passwordCheck.message ?? 'Please choose a stronger password.');
      return;
    }
    if (phone.trim() && !isValidPhone(phone)) {
      setError('Please enter a valid phone number (or leave it blank).');
      return;
    }

    if (!configured) {
      setError(
        'Supabase is not configured in this environment. Registration requires valid NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY values.'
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
        role: 'patient',
        phone: phone.trim() || undefined,
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      });

      if (signUpRes.error || !signUpRes.data) {
        setError(signUpRes.error ?? 'Registration failed. Please try again.');
        return;
      }

      if (signUpRes.data.needsEmailConfirmation) {
        setSuccessMessage(
          `Account created for ${signUpRes.data.email}. Please check your inbox to confirm your email before signing in.`
        );
        return;
      }

      // Session is active immediately — ensure profile and patient records exist
      const userId = signUpRes.data.userId;
      await upsertProfile(client, {
        id: userId,
        email: signUpRes.data.email,
        full_name: fullName.trim(),
        role: 'patient',
        phone: phone.trim() || null,
      });

      await upsertPatientProfile(client, {
        profile_id: userId,
        date_of_birth: dateOfBirth || null,
      });

      router.push('/dashboard');
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      portal="patient"
      maxWidth="lg"
      title="Create Patient Account"
      subtitle="Register to book appointments with verified doctors and manage your care."
      notice={
        !configured ? (
          <Alert variant="warning" title="Supabase Not Configured">
            Environment variables <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> are not set. Account creation is
            disabled in preview mode — you can still{' '}
            <Link href="/dashboard" className="font-semibold underline">
              explore the Dashboard demo
            </Link>
            .
          </Alert>
        ) : undefined
      }
      footer={
        <div className="space-y-2 text-center text-sm text-slate-600">
          <p>
            Already have a patient account?{' '}
            <Link href="/login" className="font-semibold text-[#2563EB] hover:underline">
              Sign In
            </Link>
          </p>
          <p>
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-700">
              &larr; Back to Patient Portal Home
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <Alert variant="error" title="Registration Error" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        )}
        {successMessage && (
          <Alert variant="success" title="Check Your Email">
            {successMessage}
          </Alert>
        )}

        <Input
          label="Full Name"
          type="text"
          name="fullName"
          autoComplete="name"
          placeholder="Jordan Taylor"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          leftIcon={<User className="h-4 w-4" />}
          portal="patient"
          required
        />

        <Input
          label="Email Address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="jordan@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="h-4 w-4" />}
          portal="patient"
          required
        />

        <Input
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          helperText="Use at least 8 characters with letters and numbers."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leftIcon={<Lock className="h-4 w-4" />}
          portal="patient"
          required
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Phone Number (Optional)"
            type="tel"
            name="phone"
            autoComplete="tel"
            placeholder="+1 (555) 234-5678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            leftIcon={<Phone className="h-4 w-4" />}
            portal="patient"
          />

          <Input
            label="Date of Birth (Optional)"
            type="date"
            name="dateOfBirth"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            leftIcon={<Calendar className="h-4 w-4" />}
            portal="patient"
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          portal="patient"
          loading={loading}
          disabled={!configured || googleLoading}
        >
          {configured
            ? 'Create Patient Account'
            : 'Registration Unavailable (Unconfigured)'}
        </Button>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-slate-400">Or</span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="lg"
          fullWidth
          portal="patient"
          loading={googleLoading}
          disabled={!configured || loading}
          leftIcon={<GoogleIcon />}
          onClick={handleGoogleSignUp}
        >
          Continue with Google
        </Button>
      </form>
    </AuthCard>
  );
}
