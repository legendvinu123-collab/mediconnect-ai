'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DemoBanner,
  PortalNavbar,
  StatusBadge,
} from '@mediconnect/shared-ui';
import type {
  DoctorApplication,
  DoctorDocument,
  DoctorVerificationStatus,
} from '@mediconnect/shared-types';
import {
  formatDateTime,
  getDocumentTypeLabel,
  getVerificationStatusMeta,
  isSupabaseConfigured,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getCurrentProfile,
  getDoctorApplicationByProfileId,
  getDoctorDocumentSignedUrl,
  listDoctorDocuments,
} from '@mediconnect/supabase';

const DEMO_APPLICATION: DoctorApplication = {
  id: 'demo-app-001',
  doctor_id: 'demo-doc-001',
  profile_id: 'demo-profile-001',
  specialty: 'Internal Medicine',
  license_number: 'MD-849201-CA',
  years_experience: 9,
  clinic_name: 'Mercy General Clinical Center',
  status: 'under_review',
  reviewer_notes:
    'Primary medical license verified against state registry; board certification under final review.',
  submitted_at: '2026-12-16T09:30:00Z',
  created_at: '2026-12-16T09:30:00Z',
  updated_at: '2026-12-17T14:15:00Z',
};

const DEMO_DOCUMENTS: DoctorDocument[] = [
  {
    id: 'demo-doc-file-1',
    application_id: 'demo-app-001',
    doctor_id: 'demo-doc-001',
    profile_id: 'demo-profile-001',
    document_type: 'medical_license',
    file_name: 'state-medical-license-2026.pdf',
    storage_path: 'demo/state-medical-license-2026.pdf',
    mime_type: 'application/pdf',
    file_size_bytes: 284120,
    verified: true,
    created_at: '2026-12-16T09:31:00Z',
    updated_at: '2026-12-16T09:31:00Z',
  },
  {
    id: 'demo-doc-file-2',
    application_id: 'demo-app-001',
    doctor_id: 'demo-doc-001',
    profile_id: 'demo-profile-001',
    document_type: 'board_certification',
    file_name: 'abim-board-certificate.pdf',
    storage_path: 'demo/abim-board-certificate.pdf',
    mime_type: 'application/pdf',
    file_size_bytes: 412890,
    verified: false,
    created_at: '2026-12-16T09:32:00Z',
    updated_at: '2026-12-16T09:32:00Z',
  },
];

const STATUS_STEPS: {
  key: DoctorVerificationStatus;
  title: string;
  description: string;
}[] = [
  {
    key: 'pending',
    title: 'Application Submitted',
    description: 'Credentials and private documents received.',
  },
  {
    key: 'under_review',
    title: 'Credentialing Review',
    description: 'Admin team verifying license & board certification.',
  },
  {
    key: 'approved',
    title: 'Approved & Active',
    description: 'Full Doctor Dashboard and patient bookings unlocked.',
  },
];

export default function VerificationPendingPage() {
  const configured = isSupabaseConfigured();

  const [loading, setLoading] = React.useState(configured);
  const [isDemo, setIsDemo] = React.useState(!configured);
  const [application, setApplication] =
    React.useState<DoctorApplication | null>(
      configured ? null : DEMO_APPLICATION,
    );
  const [documents, setDocuments] = React.useState<DoctorDocument[]>(
    configured ? [] : DEMO_DOCUMENTS,
  );
  const [demoStatus, setDemoStatus] =
    React.useState<DoctorVerificationStatus>('under_review');
  const [error, setError] = React.useState<string | null>(null);
  const [docNotice, setDocNotice] = React.useState<string | null>(null);

  const loadVerification = React.useCallback(async () => {
    if (!configured) {
      setIsDemo(true);
      setApplication({ ...DEMO_APPLICATION, status: demoStatus });
      setDocuments(DEMO_DOCUMENTS);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const client = createBrowserSupabaseClient();
      const profileRes = await getCurrentProfile(client);

      if (profileRes.error || !profileRes.data) {
        setIsDemo(true);
        setApplication({ ...DEMO_APPLICATION, status: demoStatus });
        setDocuments(DEMO_DOCUMENTS);
        return;
      }

      const appRes = await getDoctorApplicationByProfileId(
        client,
        profileRes.data.id,
      );
      if (appRes.error) {
        setError(appRes.error);
        return;
      }

      if (!appRes.data) {
        setIsDemo(false);
        setApplication(null);
        setDocuments([]);
        return;
      }

      setIsDemo(false);
      setApplication(appRes.data);

      const docsRes = await listDoctorDocuments(client, appRes.data.id);
      if (!docsRes.error && docsRes.data) {
        setDocuments(docsRes.data);
      } else {
        setDocuments(appRes.data.documents ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [configured, demoStatus]);

  React.useEffect(() => {
    loadVerification();
  }, [loadVerification]);

  const activeStatus: DoctorVerificationStatus = isDemo
    ? demoStatus
    : (application?.status ?? 'pending');
  const statusMeta = getVerificationStatusMeta(activeStatus);

  async function handleOpenDocument(doc: DoctorDocument) {
    setDocNotice(null);
    if (isDemo || !configured) {
      setDocNotice(
        `Demonstration preview: "${doc.file_name}" is stored in the private doctor-documents bucket in live environments.`,
      );
      return;
    }
    const client = createBrowserSupabaseClient();
    const res = await getDoctorDocumentSignedUrl(client, doc.storage_path);
    if (res.error || !res.data) {
      setDocNotice(res.error ?? 'Unable to generate signed document URL.');
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70">
      <PortalNavbar
        portal="doctor"
        brandHref="/"
        navLinks={[
          { label: 'Doctor Sign In', href: '/' },
          { label: 'Apply / Register', href: '/register' },
          {
            label: 'Verification Status',
            href: '/verification-pending',
            active: true,
          },
          { label: 'Dashboard', href: '/dashboard' },
        ]}
        actions={
          <Link href="/dashboard">
            <Button variant="primary" size="sm" portal="doctor">
              Go to Dashboard
            </Button>
          </Link>
        }
      />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Credential Verification Tracker
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Monitor your clinical application status, uploaded documents, and
              next steps.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            portal="doctor"
            onClick={loadVerification}
            loading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh Status
          </Button>
        </div>

        {isDemo && (
          <DemoBanner
            portal="doctor"
            title="Demonstration Data — Verification Tracker Preview"
            description={
              configured
                ? 'Sign in with a registered doctor account to view your live application, or test all 4 verification states below.'
                : 'Supabase is not configured. Use the interactive status controls below to preview each verification state.'
            }
            action={
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    'pending',
                    'under_review',
                    'approved',
                    'rejected',
                  ] as DoctorVerificationStatus[]
                ).map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    portal="doctor"
                    variant={demoStatus === st ? 'primary' : 'outline'}
                    onClick={() => setDemoStatus(st)}
                  >
                    {getVerificationStatusMeta(st).label}
                  </Button>
                ))}
              </div>
            }
          />
        )}

        {error && (
          <Alert
            variant="error"
            title="Unable to Load Application"
            onDismiss={() => setError(null)}
          >
            {error}
          </Alert>
        )}

        {!loading && !application && !isDemo && (
          <Alert variant="info" title="No Doctor Application Found">
            <div className="space-y-2">
              <p>
                Your signed-in account does not have a submitted doctor
                application yet.
              </p>
              <Link href="/register">
                <Button variant="primary" size="sm" portal="doctor">
                  Complete Doctor Registration
                </Button>
              </Link>
            </div>
          </Alert>
        )}

        {(application || isDemo) && (
          <>
            {/* Status Overview Card */}
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-emerald-600" />
                    Application Status
                    <StatusBadge status={activeStatus} dot />
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {application?.specialty ?? 'Internal Medicine'} · License{' '}
                    <span className="font-mono text-slate-700">
                      {application?.license_number ?? 'MD-849201-CA'}
                    </span>{' '}
                    · {application?.clinic_name ?? 'Mercy General Clinical Center'}
                  </CardDescription>
                </div>
                <div className="text-xs text-slate-500">
                  Submitted:{' '}
                  <span className="font-medium text-slate-700">
                    {formatDateTime(
                      application?.submitted_at ?? DEMO_APPLICATION.submitted_at,
                    )}
                  </span>
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                {activeStatus === 'rejected' ? (
                  <Alert variant="error" title="Application Requires Attention">
                    {application?.reviewer_notes ??
                      'Your credential submission was not approved. Please review the reviewer notes and re-submit updated documentation.'}
                  </Alert>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {STATUS_STEPS.map((step, idx) => {
                      const currentIdx =
                        activeStatus === 'pending'
                          ? 0
                          : activeStatus === 'under_review'
                            ? 1
                            : 2;
                      const isCompleted = idx < currentIdx || activeStatus === 'approved';
                      const isCurrent = idx === currentIdx && activeStatus !== 'approved';

                      return (
                        <div
                          key={step.key}
                          className={`rounded-xl border p-4 transition-colors ${
                            isCompleted
                              ? 'border-emerald-300 bg-emerald-50/70'
                              : isCurrent
                                ? 'border-amber-300 bg-amber-50/60'
                                : 'border-slate-200 bg-slate-50/60'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {isCompleted ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                            ) : isCurrent ? (
                              <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                            ) : (
                              <div className="h-5 w-5 rounded-full border-2 border-slate-300 shrink-0" />
                            )}
                            <p className="text-sm font-semibold text-slate-900">
                              {step.title}
                            </p>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-600">
                            {step.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {application?.reviewer_notes && activeStatus !== 'rejected' && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">
                      Reviewer Note:{' '}
                    </span>
                    {application.reviewer_notes}
                  </div>
                )}

                <p className="text-xs text-slate-500">
                  Current stage:{' '}
                  <strong className="text-slate-800">{statusMeta.label}</strong>.
                  {activeStatus === 'approved'
                    ? ' Your clinical profile is active and visible to patients.'
                    : ' Standard credentialing reviews complete within 1–2 business days.'}
                </p>
              </CardContent>
            </Card>

            {/* Submitted Documents Checklist & Timeline */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileCheck2 className="h-5 w-5 text-emerald-600" />
                    Submitted Documents Checklist
                  </CardTitle>
                  <CardDescription>
                    Stored in the private{' '}
                    <code className="font-mono text-xs">doctor-documents</code>{' '}
                    bucket.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {docNotice && (
                    <Alert
                      variant="info"
                      onDismiss={() => setDocNotice(null)}
                    >
                      {docNotice}
                    </Alert>
                  )}

                  {documents.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No uploaded documents found for this application.
                    </p>
                  ) : (
                    documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {doc.verified ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                          ) : activeStatus === 'rejected' ? (
                            <XCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                          ) : (
                            <Clock className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900">
                              {getDocumentTypeLabel(doc.document_type)}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {doc.file_name}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge
                            status={doc.verified ? 'approved' : 'pending'}
                            label={doc.verified ? 'Verified' : 'In Queue'}
                            size="sm"
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            portal="doctor"
                            onClick={() => handleOpenDocument(doc)}
                            rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                          >
                            View
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Timeline &amp; Next Steps</CardTitle>
                  <CardDescription>
                    What happens during MediConnect AI verification.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ol className="space-y-3 text-xs text-slate-600">
                    <li className="flex gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-800">
                        1
                      </span>
                      <span>
                        <strong className="text-slate-900">
                          Primary Source Check:
                        </strong>{' '}
                        Medical license number is validated against state/national
                        registries.
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-800">
                        2
                      </span>
                      <span>
                        <strong className="text-slate-900">
                          Admin Sign-Off:
                        </strong>{' '}
                        Only authorized MediConnect AI administrators can approve
                        or reject applications.
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-800">
                        3
                      </span>
                      <span>
                        <strong className="text-slate-900">
                          Clinical Activation:
                        </strong>{' '}
                        Once approved, your profile appears in Patient Discovery
                        and appointment triage is enabled.
                      </span>
                    </li>
                  </ol>

                  <div className="pt-2 flex flex-col gap-2">
                    <Link href="/dashboard">
                      <Button
                        variant="primary"
                        portal="doctor"
                        fullWidth
                        rightIcon={<ArrowRight className="h-4 w-4" />}
                      >
                        Open Doctor Dashboard
                      </Button>
                    </Link>
                    <Link href="/login">
                      <Button variant="outline" portal="doctor" fullWidth>
                        Return to Doctor Sign In
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
