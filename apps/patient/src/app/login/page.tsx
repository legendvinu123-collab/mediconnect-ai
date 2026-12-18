'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Mail } from 'lucide-react';
import { Alert, AuthCard, Button, Input } from '@mediconnect/shared-ui';
import { isNonEmpty, isSupabaseConfigured, isValidEmail } from '@mediconnect/shared-utils';
import { createBrowserSupabaseClient, getCurrentProfile, signIn } from '@mediconnect/supabase';

export default function PatientLoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [roleNotice, setRoleNotice] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRoleNotice(null);

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isNonEmpty(password)) {
      setError('Please enter your password.');
      return;
    }

    if (!configured) {
      setError(
        'Supabase authentication is not configured in this environment. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to sign in.'
      );
      return;
    }

    setLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      const result = await signIn(client, { email, password });

      if (result.error || !result.data) {
        setError(result.error ?? 'Unable to sign in. Please check your credentials.');
        return;
      }

      const profileRes = await getCurrentProfile(client);
      if (profileRes.data && profileRes.data.role !== 'patient') {
        setRoleNotice(
          `Signed in as ${profileRes.data.role}. Redirecting to your patient dashboard view.`
        );
      }

      router.push('/dashboard');
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      portal="patient"
      title="Patient Sign In"
      subtitle="Access your appointments, verified doctors, and health dashboard."
      notice={
        !configured ? (
          <Alert variant="warning" title="Supabase Not Configured">
            Environment variables <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> are not set. Authentication is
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
            New to MediConnect AI?{' '}
            <Link href="/register" className="font-semibold text-[#2563EB] hover:underline">
              Create a Patient Account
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
          <Alert variant="error" title="Sign-in Error" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        )}
        {roleNotice && <Alert variant="info">{roleNotice}</Alert>}

        <Input
          label="Email Address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="patient@example.com"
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
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leftIcon={<Lock className="h-4 w-4" />}
          portal="patient"
          required
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          portal="patient"
          loading={loading}
          disabled={!configured}
        >
          {configured ? 'Sign In to Patient Portal' : 'Sign In Unavailable (Unconfigured)'}
        </Button>
      </form>
    </AuthCard>
  );
}
