'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Alert, AuthCard, Button, Input } from '@mediconnect/shared-ui';
import { isSupabaseConfigured, isValidPassword } from '@mediconnect/shared-utils';
import { createBrowserSupabaseClient, updatePassword } from '@mediconnect/supabase';

export default function PatientResetPasswordPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const passwordCheck = isValidPassword(password);
    if (!passwordCheck.valid) {
      setError(passwordCheck.message ?? 'Please choose a stronger password.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!configured) {
      setError(
        'Supabase authentication is not configured in this environment. Password update is unavailable.'
      );
      return;
    }

    setLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      const res = await updatePassword(client, password);

      if (res.error) {
        setError(res.error);
        return;
      }

      setSuccess('Your password has been updated. Redirecting to sign in...');
      setTimeout(() => {
        router.push('/login');
        router.refresh();
      }, 1500);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      portal="patient"
      title="Set New Password"
      subtitle="Choose a strong new password for your MediConnect AI patient account."
      notice={
        !configured ? (
          <Alert variant="warning" title="Supabase Not Configured">
            Environment variables <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> are not set.
          </Alert>
        ) : undefined
      }
      footer={
        <div className="space-y-2 text-center text-sm text-slate-600">
          <p>
            <Link href="/login" className="font-semibold text-[#2563EB] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <Alert variant="error" title="Update Error" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert variant="success" title="Password Updated">
            {success}
          </Alert>
        )}

        <Input
          label="New Password"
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

        <Input
          label="Confirm New Password"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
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
          Update Password
        </Button>
      </form>
    </AuthCard>
  );
}
