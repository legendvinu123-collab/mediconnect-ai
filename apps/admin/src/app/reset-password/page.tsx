'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Lock } from 'lucide-react';
import { Alert, AuthCard, Button, Input } from '@mediconnect/shared-ui';
import {
  getErrorMessage,
  isSupabaseConfigured,
  isValidPassword,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  updatePassword,
} from '@mediconnect/supabase';

export default function AdminResetPasswordPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Password update is unavailable.',
      );
      return;
    }

    const validation = isValidPassword(password);
    if (!validation.valid) {
      setError(validation.message ?? 'Password does not meet security requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const sessionRes = await fetch('/api/admin/session', {
        method: 'GET',
        cache: 'no-store',
      });

      if (!sessionRes.ok) {
        router.replace('/access-denied');
        return;
      }

      const client = createBrowserSupabaseClient();
      const res = await updatePassword(client, password);
      if (res.error) {
        setError(res.error);
        return;
      }

      setSuccess(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      portal="admin"
      brandHref="/login"
      title="Set New Super Admin Password"
      subtitle="Choose a strong password for your authorized Super Admin account."
      notice={
        !configured ? (
          <Alert variant="warning" title="Supabase Not Configured">
            Set <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
            and{' '}
            <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
            to update your password.
          </Alert>
        ) : undefined
      }
      footer={
        <Link
          href="/login"
          className="text-sm text-purple-300 hover:text-white underline-offset-4 hover:underline"
        >
          Return to Admin Sign In
        </Link>
      }
    >
      {error && (
        <Alert variant="error" title="Password Update Failed">
          {error}
        </Alert>
      )}

      {success ? (
        <div className="space-y-4">
          <Alert variant="success" title="Password Updated">
            Your Super Admin password has been updated successfully.
          </Alert>
          <Link href="/dashboard" className="block">
            <Button
              variant="primary"
              size="lg"
              portal="admin"
              fullWidth
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Continue to Admin Dashboard
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="New Password"
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            portal="admin"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock className="h-4 w-4" />}
            required
          />

          <Input
            label="Confirm New Password"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Re-enter new password"
            portal="admin"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            leftIcon={<Lock className="h-4 w-4" />}
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            portal="admin"
            fullWidth
            loading={loading}
            disabled={!configured}
          >
            Update Password
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
