'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  Alert,
  AuthCard,
  Button,
  Input,
} from '@mediconnect/shared-ui';
import {
  getErrorMessage,
  isSupabaseConfigured,
  isValidEmail,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getCurrentProfile,
  signIn,
  signOut,
} from '@mediconnect/supabase';

export function AdminLoginView() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Live administrator sign-in is disabled.',
      );
      return;
    }

    if (!isValidEmail(email)) {
      setError('Please enter a valid administrator email address.');
      return;
    }

    if (password.length < 6) {
      setError('Please enter your administrator password.');
      return;
    }

    setLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      const signInResult = await signIn(client, { email, password });

      if (signInResult.error || !signInResult.data) {
        setError(signInResult.error ?? 'Invalid administrator credentials.');
        return;
      }

      const profileResult = await getCurrentProfile(client);
      if (profileResult.error) {
        await signOut(client);
        setError(profileResult.error);
        return;
      }

      if (!profileResult.data || profileResult.data.role !== 'admin') {
        await signOut(client);
        setError(
          'Access denied. This portal is strictly restricted to accounts with the admin role.',
        );
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to complete administrator sign-in.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      portal="admin"
      brandHref="/"
      title="Administrator Sign In"
      subtitle="Restricted access for MediConnect AI platform operations and credential verification."
      notice={
        !configured ? (
          <Alert
            variant="warning"
            title="Supabase Not Configured — Preview Available"
          >
            <p>
              Set <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
              and{' '}
              <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
              to enable live administrator authentication. No fake auth is used.
            </p>
            <div className="mt-3">
              <Link href="/dashboard">
                <Button
                  variant="secondary"
                  size="sm"
                  portal="admin"
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                >
                  Open Demonstration Dashboard
                </Button>
              </Link>
            </div>
          </Alert>
        ) : (
          <div className="rounded-xl border border-purple-500/30 bg-purple-950/60 px-4 py-3 text-xs text-purple-200 flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-purple-300 shrink-0" />
            <span>
              Role-based access control active. Only verified{' '}
              <strong className="text-white">admin</strong> profiles are permitted.
            </span>
          </div>
        )
      }
      footer={
        <div className="space-y-2">
          <p className="text-slate-300">
            Authorized personnel only. All sign-in attempts and verification
            actions are logged.
          </p>
          <div className="flex items-center justify-center gap-4 text-xs text-purple-300">
            <Link href="/dashboard" className="hover:text-white underline-offset-4 hover:underline">
              Admin Dashboard
            </Link>
            <span aria-hidden="true">•</span>
            <Link href="/applications" className="hover:text-white underline-offset-4 hover:underline">
              Doctor Applications
            </Link>
          </div>
        </div>
      }
    >
      {error && (
        <Alert variant="error" title="Authentication Blocked">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Administrator Email"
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

        <Input
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          portal="admin"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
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
          leftIcon={<ShieldAlert className="h-4 w-4" />}
        >
          {configured ? 'Verify & Sign In' : 'Sign In Disabled (Unconfigured)'}
        </Button>
      </form>
    </AuthCard>
  );
}
