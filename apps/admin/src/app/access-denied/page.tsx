'use client';

import * as React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft, Stethoscope, User } from 'lucide-react';
import { Alert, AuthCard, Button } from '@mediconnect/shared-ui';
import {
  getPublicSupabaseConfig,
  isSupabaseConfigured,
} from '@mediconnect/shared-utils';
import { createBrowserSupabaseClient, signOut } from '@mediconnect/supabase';

export default function AccessDeniedPage() {
  const { patientUrl, doctorUrl } = getPublicSupabaseConfig();

  React.useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const client = createBrowserSupabaseClient();
    if (client) {
      void signOut(client);
    }
  }, []);

  return (
    <AuthCard
      portal="admin"
      brandHref="/login"
      title="Access Denied (403)"
      subtitle="This administrative portal is restricted to the authorized Super Admin account."
      notice={
        <Alert variant="error" title="Unauthorized Account">
          Your signed-in account does not have Super Admin authorization for this
          portal. Any active session on this origin has been signed out.
        </Alert>
      }
      footer={
        <p className="text-slate-300 text-xs">
          If you are a patient or physician, please use your dedicated MediConnect
          AI portal below.
        </p>
      }
    >
      <div className="flex flex-col items-center text-center space-y-4 py-2">
        <div className="h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <p className="text-sm text-slate-600">
          Public registration is disabled for the Admin Portal. Only the
          server-authorized Super Admin account may access administrative
          routes.
        </p>

        <div className="w-full space-y-2.5 pt-2">
          <Link href="/login" className="block">
            <Button
              variant="primary"
              size="md"
              portal="admin"
              fullWidth
              leftIcon={<ArrowLeft className="h-4 w-4" />}
            >
              Return to Admin Sign In
            </Button>
          </Link>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <a href={`${patientUrl}/login`}>
              <Button
                variant="outline"
                size="sm"
                portal="admin"
                fullWidth
                leftIcon={<User className="h-4 w-4" />}
              >
                Patient Portal
              </Button>
            </a>
            <a href={`${doctorUrl}/login`}>
              <Button
                variant="outline"
                size="sm"
                portal="admin"
                fullWidth
                leftIcon={<Stethoscope className="h-4 w-4" />}
              >
                Doctor Portal
              </Button>
            </a>
          </div>
        </div>
      </div>
    </AuthCard>
  );
}
