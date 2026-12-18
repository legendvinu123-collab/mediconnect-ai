'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Mail } from 'lucide-react';
import { Alert, AuthCard, Button, Input } from '@mediconnect/shared-ui';
import { isNonEmpty, isSupabaseConfigured, isValidEmail } from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getCurrentProfile,
  signIn,
  signInWithGoogle,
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

export default function PatientLoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [roleNotice, setRoleNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlError = params.get('error');
    if (urlError) {
      setError(urlError);
    }
  }, []);

  async function handleGoogleSignIn() {
    setError(null);
    if (!configured) {
      setError(
        'Supabase authentication is not configured in this environment. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to continue with Google.'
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
        setError(res.error ?? 'Unable to start Google sign-in.');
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

        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-[#2563EB] hover:underline"
          >
            Forgot password?
          </Link>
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
          {configured ? 'Sign In to Patient Portal' : 'Sign In Unavailable (Unconfigured)'}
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
          onClick={handleGoogleSignIn}
        >
          Continue with Google
        </Button>
      </form>
    </AuthCard>
  );
}
