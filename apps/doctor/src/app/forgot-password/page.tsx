'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import {
  Alert,
  AuthCard,
  Button,
  Input,
  PortalNavbar,
} from '@mediconnect/shared-ui';
import { isSupabaseConfigured, isValidEmail } from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  requestPasswordReset,
} from '@mediconnect/supabase';

export default function DoctorForgotPasswordPage() {
  const configured = isSupabaseConfigured();

  const [email, setEmail] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldError, setFieldError] = React.useState<string | undefined>();
  const [submitted, setSubmitted] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!isValidEmail(email)) {
      setFieldError('Please enter a valid clinical email address.');
      return;
    }
    setFieldError(undefined);

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Password reset is unavailable.',
      );
      return;
    }

    setLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      const res = await requestPasswordReset(
        client,
        email,
        `${window.location.origin}/auth/callback?next=/reset-password`,
      );

      if (res.error) {
        setError(res.error);
        return;
      }

      setSubmitted(true);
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
          { label: 'Doctor Sign In', href: '/' },
          { label: 'Apply / Register', href: '/register' },
          { label: 'Verification Status', href: '/verification-pending' },
          { label: 'Dashboard', href: '/dashboard' },
        ]}
      />

      <main className="flex-1 flex items-center justify-center bg-gradient-to-b from-emerald-50/50 via-white to-white px-4 py-12">
        <div className="w-full max-w-md">
          <AuthCard
            portal="doctor"
            title="Reset Practitioner Password"
            subtitle="Enter your clinical email and we will send you a secure password recovery link."
            brandHref="/"
            maxWidth="md"
            notice={
              !configured ? (
                <Alert variant="warning" title="Supabase Not Configured">
                  Password recovery requires{' '}
                  <code className="font-mono text-xs">
                    NEXT_PUBLIC_SUPABASE_URL
                  </code>{' '}
                  and{' '}
                  <code className="font-mono text-xs">
                    NEXT_PUBLIC_SUPABASE_ANON_KEY
                  </code>
                  .
                </Alert>
              ) : null
            }
            footer={
              <div className="text-center text-sm text-slate-600">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Doctor Sign In
                </Link>
              </div>
            }
          >
            {submitted ? (
              <Alert variant="success" title="Recovery Email Sent">
                If an account exists for <strong>{email.trim()}</strong>, a
                password reset link has been sent. Please check your inbox and
                follow the link to set a new password.
              </Alert>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {error && (
                  <Alert
                    variant="error"
                    title="Reset Request Failed"
                    onDismiss={() => setError(null)}
                  >
                    {error}
                  </Alert>
                )}

                <Input
                  id="reset-email"
                  type="email"
                  label="Clinical Email"
                  placeholder="dr.patel@hospital.org"
                  autoComplete="email"
                  portal="doctor"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={fieldError}
                  leftIcon={<Mail className="h-4 w-4" />}
                  required
                />

                <Button
                  type="submit"
                  variant="primary"
                  portal="doctor"
                  size="lg"
                  fullWidth
                  loading={loading}
                  disabled={!configured}
                >
                  Send Recovery Link
                </Button>
              </form>
            )}
          </AuthCard>
        </div>
      </main>
    </div>
  );
}
