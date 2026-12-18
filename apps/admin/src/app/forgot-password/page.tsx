'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { Alert, AuthCard, Button, Input } from '@mediconnect/shared-ui';
import {
  getErrorMessage,
  isSupabaseConfigured,
  isValidEmail,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  requestPasswordReset,
} from '@mediconnect/supabase';

export default function AdminForgotPasswordPage() {
  const configured = isSupabaseConfigured();

  const [email, setEmail] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Password reset is unavailable.',
      );
      return;
    }

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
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
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to send password reset email.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      portal="admin"
      brandHref="/login"
      title="Reset Super Admin Password"
      subtitle="Enter your administrator email address to receive a recovery link."
      notice={
        !configured ? (
          <Alert variant="warning" title="Supabase Not Configured">
            Set <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
            and{' '}
            <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
            to enable password recovery.
          </Alert>
        ) : undefined
      }
      footer={
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm text-purple-300 hover:text-white underline-offset-4 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Admin Sign In
        </Link>
      }
    >
      {error && (
        <Alert variant="error" title="Reset Failed">
          {error}
        </Alert>
      )}

      {submitted ? (
        <Alert variant="success" title="Check Your Inbox">
          If that email is associated with an authorized Super Admin account, a
          password reset link has been sent.
        </Alert>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Super Admin Email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="admin@mediconnect.ai"
            portal="admin"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leftIcon={<Mail className="h-4 w-4" />}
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
            leftIcon={<Send className="h-4 w-4" />}
          >
            Send Reset Link
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
