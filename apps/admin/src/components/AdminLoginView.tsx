'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Alert, AuthCard, Button, Input } from '@mediconnect/shared-ui';
import {
  getErrorMessage,
  isSupabaseConfigured,
  isValidEmail,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getCurrentProfile,
  isSuperAdminRole,
  signIn,
  signInWithGoogle,
  signOut,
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

export function AdminLoginView() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Live Super Admin sign-in is disabled.',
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
      if (
        profileResult.error ||
        !profileResult.data ||
        !isSuperAdminRole(profileResult.data.role)
      ) {
        await signOut(client);
        router.push('/access-denied');
        return;
      }

      const sessionVerify = await fetch('/api/admin/session', {
        method: 'GET',
        cache: 'no-store',
      });

      if (!sessionVerify.ok) {
        await signOut(client);
        router.push('/access-denied');
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to complete Super Admin sign-in.'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);

    if (!configured) {
      setError(
        'Supabase environment variables are not configured. Google OAuth is disabled.',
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
        setError(res.error ?? 'Unable to initiate Google sign-in.');
        setGoogleLoading(false);
        return;
      }

      window.location.assign(res.data.url);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to start Google sign-in.'));
      setGoogleLoading(false);
    }
  };

  return (
    <AuthCard
      portal="admin"
      brandHref="/"
      title="Super Admin Sign In"
      subtitle="Restricted access for the authorized MediConnect AI platform Super Admin."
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
              to enable live Super Admin authentication. No fake auth is used.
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
              Server-enforced RBAC active. Only the authorized{' '}
              <strong className="text-white">super_admin</strong> account is
              permitted.
            </span>
          </div>
        )
      }
      footer={
        <div className="space-y-2">
          <p className="text-slate-300">
            Public registration is disabled. All sign-in attempts and
            verification actions are logged.
          </p>
        </div>
      }
    >
      {error && (
        <Alert variant="error" title="Authentication Blocked">
          {error}
        </Alert>
      )}

      <div className="space-y-4">
        <Button
          type="button"
          variant="outline"
          size="lg"
          portal="admin"
          fullWidth
          loading={googleLoading}
          disabled={!configured || loading}
          onClick={() => void handleGoogleSignIn()}
          leftIcon={<GoogleIcon />}
        >
          Continue with Google
        </Button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-slate-200" />
          <span className="mx-3 shrink text-xs uppercase tracking-wider text-slate-400">
            or email &amp; password
          </span>
          <div className="flex-grow border-t border-slate-200" />
        </div>
      </div>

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

        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-purple-700 hover:text-purple-900 underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          portal="admin"
          fullWidth
          loading={loading}
          disabled={!configured || googleLoading}
          leftIcon={<ShieldAlert className="h-4 w-4" />}
        >
          {configured ? 'Verify & Sign In' : 'Sign In Disabled (Unconfigured)'}
        </Button>
      </form>
    </AuthCard>
  );
}
