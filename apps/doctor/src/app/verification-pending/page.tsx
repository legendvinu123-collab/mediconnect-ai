'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  History,
  RefreshCw,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DemoBanner,
  PortalNavbar,
  Select,
  StatusBadge,
  Textarea,
} from '@mediconnect/shared-ui';
import type {
  DoctorApplication,
  DoctorApplicationHistory,
  DoctorDocument,
  DoctorDocumentType,
  DoctorVerificationStatus,
  Notification,
} from '@mediconnect/shared-types';
import { DOCTOR_VERIFICATION_STATUSES } from '@mediconnect/shared-types';
import {
  formatDateTime,
  getDocumentTypeLabel,
  getVerificationStatusMeta,
  isSupabaseConfigured,
  validateDocumentFile,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getCurrentProfile,
  getDoctorApplicationByProfileId,
  getDoctorDocumentSignedUrl,
  listDoctorApplicationHistory,
  listDoctorDocuments,
  listNotifications,
  markNotificationRead,
  resubmitDoctorApplication,
  submitDraftApplication,
  uploadDoctorDocument,
} from '@mediconnect/supabase';

const DEMO_APPLICATION: DoctorApplication = {
  id: 'demo-app-001',
  doctor_id: 'demo-doc-001',
  profile_id: 'demo-profile-001',
  specialty: 'Internal Medicine',
  license_number: 'MD-849201-CA',
  years_experience: 9,
  medical_degree: 'MBBS, MD (Internal Medicine)',
  university: 'Johns Hopkins University School of Medicine',
  graduation_year: 2016,
  council_name: 'Medical Board of California',
  clinic_name: 'Mercy General Clinical Center',
  status: 'under_review',
  verification_notes:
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
    document_type: 'medical_degree',
    file_name: 'md-degree-certificate.pdf',
    storage_path: 'demo/md-degree-certificate.pdf',
    mime_type: 'application/pdf',
    file_size_bytes: 312400,
    verified: true,
    created_at: '2026-12-16T09:30:00Z',
    updated_at: '2026-12-16T09:30:00Z',
  },
  {
    id: 'demo-doc-file-2',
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
];

const DEMO_HISTORY: DoctorApplicationHistory[] = [
  {
    id: 'hist-2',
    application_id: 'demo-app-001',
    doctor_id: 'demo-doc-001',
    previous_status: 'pending',
    new_status: 'under_review',
    reason: 'Assigned to credentialing reviewer',
    notes: 'Medical license matched state registry.',
    created_at: '2026-12-17T14:15:00Z',
  },
  {
    id: 'hist-1',
    application_id: 'demo-app-001',
    doctor_id: 'demo-doc-001',
    previous_status: null,
    new_status: 'pending',
    reason: 'Application submitted for verification',
    created_at: '2026-12-16T09:30:00Z',
  },
];

const DOC_TYPE_OPTIONS: { value: DoctorDocumentType; label: string }[] = [
  { value: 'medical_degree', label: 'Medical Degree Certificate' },
  { value: 'academic_document', label: 'Supporting Academic Document' },
  { value: 'medical_license', label: 'Medical Registration / License' },
  { value: 'government_id', label: 'Government Identity Document' },
  { value: 'board_certification', label: 'Board Certification' },
  { value: 'other', label: 'Additional Professional Document' },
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
    description: 'Admin verifying license & medical council records.',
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
  const [profileId, setProfileId] = React.useState<string | null>(null);
  const [application, setApplication] =
    React.useState<DoctorApplication | null>(
      configured ? null : DEMO_APPLICATION,
    );
  const [documents, setDocuments] = React.useState<DoctorDocument[]>(
    configured ? [] : DEMO_DOCUMENTS,
  );
  const [history, setHistory] = React.useState<DoctorApplicationHistory[]>(
    configured ? [] : DEMO_HISTORY,
  );
  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const [demoStatus, setDemoStatus] =
    React.useState<DoctorVerificationStatus>('under_review');

  const [uploadDocType, setUploadDocType] =
    React.useState<DoctorDocumentType>('other');
  const [uploadFile, setUploadFile] = React.useState<File | null>(null);
  const [resubmitNotes, setResubmitNotes] = React.useState('');
  const [submittingAction, setSubmittingAction] = React.useState(false);

  const [error, setError] = React.useState<string | null>(null);
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);

  const loadVerification = React.useCallback(async () => {
    if (!configured) {
      setIsDemo(true);
      setApplication({ ...DEMO_APPLICATION, status: demoStatus });
      setDocuments(DEMO_DOCUMENTS);
      setHistory(DEMO_HISTORY);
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
        setHistory(DEMO_HISTORY);
        return;
      }

      setProfileId(profileRes.data.id);

      const [appRes, notifRes] = await Promise.all([
        getDoctorApplicationByProfileId(client, profileRes.data.id),
        listNotifications(client, profileRes.data.id),
      ]);

      if (notifRes.data) {
        setNotifications(notifRes.data);
      }

      if (appRes.error) {
        setError(appRes.error);
        return;
      }

      if (!appRes.data) {
        setIsDemo(false);
        setApplication(null);
        setDocuments([]);
        setHistory([]);
        return;
      }

      setIsDemo(false);
      setApplication(appRes.data);

      const [docsRes, histRes] = await Promise.all([
        listDoctorDocuments(client, appRes.data.id),
        listDoctorApplicationHistory(client, appRes.data.id),
      ]);

      if (!docsRes.error && docsRes.data) {
        setDocuments(docsRes.data);
      } else {
        setDocuments(appRes.data.documents ?? []);
      }

      if (!histRes.error && histRes.data) {
        setHistory(histRes.data);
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
    setActionMessage(null);
    if (isDemo || !configured) {
      setActionMessage(
        `Demonstration preview: "${doc.file_name}" is accessed via short-lived signed URLs from the private doctor-documents bucket in live environments.`,
      );
      return;
    }
    const client = createBrowserSupabaseClient();
    const res = await getDoctorDocumentSignedUrl(client, doc.storage_path);
    if (res.error || !res.data) {
      setError(res.error ?? 'Unable to generate signed document URL.');
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
  }

  async function handleUploadAdditionalDoc(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setActionMessage(null);

    const check = validateDocumentFile(uploadFile);
    if (!check.valid || !uploadFile) {
      setError(check.error ?? 'Please select a valid document file.');
      return;
    }

    if (isDemo || !configured || !application || !profileId) {
      setError(
        'Additional document uploads require a signed-in practitioner session with Supabase configured.',
      );
      return;
    }

    setSubmittingAction(true);
    try {
      const client = createBrowserSupabaseClient();
      const res = await uploadDoctorDocument(client, {
        profileId,
        doctorId: application.doctor_id,
        applicationId: application.id,
        documentType: uploadDocType,
        file: uploadFile,
      });

      if (res.error || !res.data) {
        setError(res.error ?? 'Failed to upload document.');
        return;
      }

      setUploadFile(null);
      setActionMessage(
        `Uploaded "${res.data.file_name}" to private storage.`,
      );
      await loadVerification();
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleSubmitDraftOrResubmit() {
    if (isDemo || !configured || !application || !profileId) return;
    setError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      const client = createBrowserSupabaseClient();
      const res =
        activeStatus === 'draft'
          ? await submitDraftApplication(client, {
              applicationId: application.id,
              doctorId: application.doctor_id,
              profileId,
            })
          : await resubmitDoctorApplication(client, {
              applicationId: application.id,
              doctorId: application.doctor_id,
              profileId,
              notes: resubmitNotes.trim() || null,
            });

      if (res.error) {
        setError(res.error);
        return;
      }

      setResubmitNotes('');
      setActionMessage(
        'Application submitted for administrator verification.',
      );
      await loadVerification();
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleMarkNotificationRead(id: string) {
    if (!configured) return;
    const client = createBrowserSupabaseClient();
    await markNotificationRead(client, id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
  }

  const canUploadOrResubmit =
    activeStatus === 'draft' || activeStatus === 'additional_info_required';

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
              Monitor your clinical application status, review history, and
              uploaded verification documents.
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
                ? 'Sign in with a registered doctor account to view your live application, or preview all 7 verification states below.'
                : 'Supabase is not configured. Use the interactive status controls below to preview all 7 verification states.'
            }
            action={
              <div className="flex flex-wrap items-center gap-1.5">
                {DOCTOR_VERIFICATION_STATUSES.map((st) => (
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
            title="Verification Error"
            onDismiss={() => setError(null)}
          >
            {error}
          </Alert>
        )}

        {actionMessage && (
          <Alert
            variant="info"
            onDismiss={() => setActionMessage(null)}
          >
            {actionMessage}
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
                  <CardTitle className="flex flex-wrap items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-emerald-600" />
                    Application Status
                    <StatusBadge status={activeStatus} dot />
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {application?.specialty ?? 'Internal Medicine'} · Reg{' '}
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

              <CardContent className="space-y-5">
                {activeStatus === 'rejected' && (
                  <Alert variant="error" title="Application Rejected">
                    {application?.rejection_reason ??
                      application?.reviewer_notes ??
                      'Your credential submission was rejected by the reviewing administrator.'}
                  </Alert>
                )}

                {activeStatus === 'suspended' && (
                  <Alert variant="error" title="Practitioner Account Suspended">
                    {application?.rejection_reason ??
                      application?.verification_notes ??
                      'Your clinical privileges are currently suspended pending administrative review.'}
                  </Alert>
                )}

                {activeStatus === 'additional_info_required' && (
                  <Alert
                    variant="warning"
                    title="Additional Documents / Information Required"
                  >
                    {application?.requested_documents_note ??
                      application?.verification_notes ??
                      'An administrator requested additional documentation. Please upload the requested files below and resubmit your application.'}
                  </Alert>
                )}

                {activeStatus === 'draft' && (
                  <Alert variant="info" title="Draft Saved — Not Yet Submitted">
                    Your application is saved as a draft. Upload any remaining
                    documents below and click Submit Application to enter the
                    verification queue.
                  </Alert>
                )}

                {activeStatus !== 'rejected' &&
                  activeStatus !== 'suspended' && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      {STATUS_STEPS.map((step, idx) => {
                        const currentIdx =
                          activeStatus === 'draft'
                            ? -1
                            : activeStatus === 'pending' ||
                                activeStatus === 'additional_info_required'
                              ? 0
                              : activeStatus === 'under_review'
                                ? 1
                                : 2;
                        const isCompleted =
                          idx < currentIdx || activeStatus === 'approved';
                        const isCurrent =
                          idx === currentIdx && activeStatus !== 'approved';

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

                {(application?.verification_notes ||
                  application?.reviewer_notes) &&
                  activeStatus !== 'rejected' && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">
                        Verification Note:{' '}
                      </span>
                      {application.verification_notes ??
                        application.reviewer_notes}
                    </div>
                  )}

                <p className="text-xs text-slate-500">
                  Current stage:{' '}
                  <strong className="text-slate-800">{statusMeta.label}</strong>.
                  {activeStatus === 'approved'
                    ? ' Your clinical profile is active and visible to patients.'
                    : ' Only authorized MediConnect AI administrators can approve or update verification status.'}
                </p>
              </CardContent>
            </Card>

            {/* Additional Upload & Resubmit Card for Draft or Additional Info Required */}
            {canUploadOrResubmit && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                    {activeStatus === 'draft'
                      ? 'Complete & Submit Draft Application'
                      : 'Upload Requested Documents & Resubmit'}
                  </CardTitle>
                  <CardDescription>
                    Attach additional private verification files (PDF, PNG,
                    JPG, WEBP up to 10 MB) and submit for review.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <form
                    onSubmit={handleUploadAdditionalDoc}
                    className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-4">
                      <Select
                        id="additional-doc-type"
                        label="Document Type"
                        portal="doctor"
                        options={DOC_TYPE_OPTIONS}
                        value={uploadDocType}
                        onChange={(e) =>
                          setUploadDocType(
                            e.target.value as DoctorDocumentType,
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label
                        htmlFor="additional-doc-file"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Select File
                      </label>
                      <input
                        id="additional-doc-file"
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={(e) =>
                          setUploadFile(e.target.files?.[0] ?? null)
                        }
                        className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Button
                        type="submit"
                        variant="outline"
                        portal="doctor"
                        fullWidth
                        loading={submittingAction}
                        disabled={isDemo || !configured}
                        leftIcon={<Upload className="h-4 w-4" />}
                      >
                        Upload File
                      </Button>
                    </div>
                  </form>

                  {activeStatus === 'additional_info_required' && (
                    <Textarea
                      id="resubmit-notes"
                      label="Response Note for Reviewer (Optional)"
                      placeholder="Describe the updated documents or clarifications provided..."
                      portal="doctor"
                      rows={2}
                      value={resubmitNotes}
                      onChange={(e) => setResubmitNotes(e.target.value)}
                    />
                  )}

                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="primary"
                      portal="doctor"
                      loading={submittingAction}
                      disabled={isDemo || !configured}
                      onClick={handleSubmitDraftOrResubmit}
                    >
                      {activeStatus === 'draft'
                        ? 'Submit Draft for Verification'
                        : 'Resubmit Application'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Documents Checklist & Application History */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileCheck2 className="h-5 w-5 text-emerald-600" />
                    Submitted Documents Checklist
                  </CardTitle>
                  <CardDescription>
                    Private{' '}
                    <code className="font-mono text-xs">doctor-documents</code>{' '}
                    bucket (signed URLs only).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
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

              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <History className="h-5 w-5 text-emerald-600" />
                    Application History
                  </CardTitle>
                  <CardDescription>
                    Audit trail of status changes and verification reviews.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {history.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No status transitions recorded yet.
                    </p>
                  ) : (
                    <ol className="space-y-3">
                      {history.map((entry) => (
                        <li
                          key={entry.id}
                          className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <StatusBadge status={entry.new_status} size="sm" />
                            <span className="text-slate-400">
                              {formatDateTime(entry.created_at)}
                            </span>
                          </div>
                          {entry.reason && (
                            <p className="font-medium text-slate-800 pt-1">
                              {entry.reason}
                            </p>
                          )}
                          {entry.notes && (
                            <p className="text-slate-600">{entry.notes}</p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}

                  {notifications.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <Bell className="h-3.5 w-3.5 text-emerald-600" />
                        Verification Notifications
                      </p>
                      {notifications.slice(0, 3).map((notif) => (
                        <div
                          key={notif.id}
                          className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              {notif.title}
                            </p>
                            <p className="text-slate-600">{notif.message}</p>
                          </div>
                          {!notif.is_read && (
                            <Button
                              variant="ghost"
                              size="sm"
                              portal="doctor"
                              onClick={() => handleMarkNotificationRead(notif.id)}
                            >
                              Mark read
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap gap-2">
                    <Link href="/dashboard" className="flex-1">
                      <Button
                        variant="primary"
                        portal="doctor"
                        fullWidth
                        rightIcon={<ArrowRight className="h-4 w-4" />}
                      >
                        Open Doctor Dashboard
                      </Button>
                    </Link>
                    <Badge variant="default" size="sm">
                      {statusMeta.label}
                    </Badge>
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
