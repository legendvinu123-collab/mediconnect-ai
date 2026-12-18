'use client';

import * as React from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';
import { Alert, AuthCard, Button, Input } from '@mediconnect/shared-ui';
import { isSupabaseConfigured, isValidEmail } from '@mediconnect/shared-utils';
import { createBrowserSupabaseClient, requestPasswordReset } from '@mediconnect/supabase';

export default function PatientForgotPasswordPage() {
  const configured = isSupabaseConfigured();

  const [email, setEmail] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!configured) {
      setError(
        'Supabase authentication is not configured in this environment. Password reset is unavailable.'
      );
      return;
    }

    setLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      const res = await requestPasswordReset(
        client,
        email,
        `${window.location.origin}/auth/callback?next=/reset-password`
      );

      if (res.error) {
        setError(res.error);
        return;
      }

      setSuccess(
        `If an account exists for ${email.trim()}, a password reset link has been sent to your inbox.`
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      portal="patient"
      title="Reset Your Password"
      subtitle="Enter your patient account email and we will send you a reset link."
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
            Remembered your password?{' '}
            <Link href="/login" className="font-semibold text-[#2563EB] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <Alert variant="error" title="Reset Error" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert variant="success" title="Reset Link Sent">
            {success}
          </Alert>
        )}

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

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          portal="patient"
          loading={loading}
          disabled={!configured}
        >
          Send Reset Link
        </Button>
      </form>
    </AuthCard>
  );
}
