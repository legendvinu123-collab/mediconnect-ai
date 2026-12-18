'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import {
  Alert,
  AuthCard,
  Button,
  Input,
  PortalNavbar,
} from '@mediconnect/shared-ui';
import { isSupabaseConfigured, isValidPassword } from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  updatePassword,
} from '@mediconnect/supabase';

export default function DoctorResetPasswordPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<{
    password?: string;
    confirmPassword?: string;
  }>({});
  const [updated, setUpdated] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const nextErrors: { password?: string; confirmPassword?: string } = {};
    const pwCheck = isValidPassword(password);
    if (!pwCheck.valid) {
      nextErrors.password =
        pwCheck.message ?? 'Password must be at least 8 characters.';
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Password update is unavailable.',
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

      setUpdated(true);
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
            title="Set New Password"
            subtitle="Choose a strong password for your MediConnect AI Doctor Portal account."
            brandHref="/"
            maxWidth="md"
            notice={
              !configured ? (
                <Alert variant="warning" title="Supabase Not Configured">
                  Password update requires{' '}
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
            {updated ? (
              <div className="space-y-4">
                <Alert variant="success" title="Password Updated">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
                    <span>
                      Your password has been updated. You can now continue to
                      your Doctor Portal workspace.
                    </span>
                  </div>
                </Alert>
                <Button
                  type="button"
                  variant="primary"
                  portal="doctor"
                  size="lg"
                  fullWidth
                  onClick={() => router.push('/dashboard')}
                >
                  Continue to Dashboard
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {error && (
                  <Alert
                    variant="error"
                    title="Update Failed"
                    onDismiss={() => setError(null)}
                  >
                    {error}
                  </Alert>
                )}

                <Input
                  id="new-password"
                  type="password"
                  label="New Password"
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  portal="doctor"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={fieldErrors.password}
                  leftIcon={<Lock className="h-4 w-4" />}
                  required
                />

                <Input
                  id="confirm-password"
                  type="password"
                  label="Confirm New Password"
                  placeholder="Re-enter your new password"
                  autoComplete="new-password"
                  portal="doctor"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  error={fieldErrors.confirmPassword}
                  leftIcon={<Lock className="h-4 w-4" />}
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
                  Update Password
                </Button>
              </form>
            )}
          </AuthCard>
        </div>
      </main>
    </div>
  );
}
