'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  Filter,
  GraduationCap,
  History,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DoctorApplication,
  DoctorApplicationHistory,
  DoctorVerificationStatus,
  Profile,
} from '@mediconnect/shared-types';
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
  EmptyState,
  Input,
  Select,
  StatusBadge,
  Textarea,
} from '@mediconnect/shared-ui';
import {
  formatDate,
  formatDateTime,
  getDocumentTypeLabel,
  getErrorMessage,
  isSupabaseConfigured,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getCurrentProfile,
  getDoctorDocumentSignedUrl,
  isSuperAdminRole,
  listDoctorApplicationHistory,
  listDoctorApplications,
  signOut,
} from '@mediconnect/supabase';
import { AdminShell } from '@/components/AdminShell';
import { DEMO_APPLICATIONS, DEMO_APPLICATION_HISTORY } from '@/lib/demo-data';

type StatusFilter = 'all' | DoctorVerificationStatus;

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DoctorApplicationsPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [applications, setApplications] =
    React.useState<DoctorApplication[]>(DEMO_APPLICATIONS);
  const [adminProfile, setAdminProfile] = React.useState<Profile | null>(null);
  const [isDemoMode, setIsDemoMode] = React.useState(!configured);
  const [authRequired, setAuthRequired] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');

  const [selectedApp, setSelectedApp] = React.useState<DoctorApplication | null>(
    null,
  );
  const [historyItems, setHistoryItems] = React.useState<
    DoctorApplicationHistory[]
  >([]);
  const [historyLoading, setHistoryLoading] = React.useState(false);

  const [officialRegistryVerified, setOfficialRegistryVerified] =
    React.useState(false);
  const [registryReference, setRegistryReference] = React.useState('');
  const [verificationNotes, setVerificationNotes] = React.useState('');
  const [requestedDocumentsNote, setRequestedDocumentsNote] =
    React.useState('');
  const [rejectionReason, setRejectionReason] = React.useState('');

  const [actionLoading, setActionLoading] =
    React.useState<DoctorVerificationStatus | null>(null);
  const [drawerError, setDrawerError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    variant: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);
  const [docNotice, setDocNotice] = React.useState<string | null>(null);

  const loadApplications = React.useCallback(async () => {
    setLoading(true);
    if (!configured) {
      setIsDemoMode(true);
      setAuthRequired(false);
      setApplications(DEMO_APPLICATIONS);
      setLoading(false);
      return;
    }

    try {
      const client = createBrowserSupabaseClient();
      if (!client) {
        setIsDemoMode(true);
        setAuthRequired(false);
        setApplications(DEMO_APPLICATIONS);
        setLoading(false);
        return;
      }

      const profileRes = await getCurrentProfile(client);

      if (profileRes.error || !profileRes.data) {
        setAuthRequired(true);
        setIsDemoMode(true);
        setAdminProfile(null);
        setApplications(DEMO_APPLICATIONS);
        setLoading(false);
        return;
      }

      if (!isSuperAdminRole(profileRes.data.role)) {
        await signOut(client);
        router.replace('/access-denied');
        return;
      }

      const sessionVerify = await fetch('/api/admin/session', {
        method: 'GET',
        cache: 'no-store',
      });
      if (!sessionVerify.ok) {
        await signOut(client);
        router.replace('/access-denied');
        return;
      }

      setAdminProfile(profileRes.data);
      setAuthRequired(false);
      setIsDemoMode(false);

      const appsRes = await listDoctorApplications(client);
      if (appsRes.error) {
        setFeedback({
          variant: 'error',
          message: appsRes.error,
        });
      } else {
        setApplications(appsRes.data ?? []);
      }
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(err, 'Failed to load doctor applications.'),
      });
    } finally {
      setLoading(false);
    }
  }, [configured, router]);

  React.useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const openDrawer = async (app: DoctorApplication) => {
    setSelectedApp(app);
    setOfficialRegistryVerified(Boolean(app.official_registry_verified));
    setRegistryReference(app.registry_reference ?? '');
    setVerificationNotes(app.verification_notes ?? app.reviewer_notes ?? '');
    setRequestedDocumentsNote(app.requested_documents_note ?? '');
    setRejectionReason(app.rejection_reason ?? '');
    setDrawerError(null);
    setDocNotice(null);

    if (isDemoMode || !configured) {
      setHistoryItems(DEMO_APPLICATION_HISTORY[app.id] ?? []);
      return;
    }

    setHistoryLoading(true);
    try {
      const client = createBrowserSupabaseClient();
      const histRes = await listDoctorApplicationHistory(client, app.id);
      setHistoryItems(histRes.data ?? []);
    } finally {
      setHistoryLoading(false);
    }
  };

  const closeDrawer = () => {
    setSelectedApp(null);
    setHistoryItems([]);
    setDrawerError(null);
    setDocNotice(null);
  };

  const handleStatusUpdate = async (
    targetApp: DoctorApplication,
    nextStatus:
      | 'under_review'
      | 'additional_info_required'
      | 'approved'
      | 'rejected'
      | 'suspended',
  ) => {
    setDrawerError(null);
    setFeedback(null);

    if (nextStatus === 'approved' && !officialRegistryVerified) {
      setDrawerError(
        'Confirm official medical council / NMC registry verification before approving.',
      );
      return;
    }

    if (nextStatus === 'rejected' && !rejectionReason.trim()) {
      setDrawerError('Enter a rejection reason before rejecting this application.');
      return;
    }

    if (
      nextStatus === 'additional_info_required' &&
      !requestedDocumentsNote.trim()
    ) {
      setDrawerError(
        'Specify which additional documents or clarifications are required.',
      );
      return;
    }

    setActionLoading(nextStatus);

    try {
      if (isDemoMode || !configured || !adminProfile) {
        const now = new Date().toISOString();
        const updated: DoctorApplication = {
          ...targetApp,
          status: nextStatus,
          official_registry_verified: officialRegistryVerified,
          registry_reference: registryReference.trim() || null,
          verification_notes: verificationNotes.trim() || null,
          reviewer_notes: verificationNotes.trim() || null,
          rejection_reason:
            nextStatus === 'rejected' ? rejectionReason.trim() : targetApp.rejection_reason ?? null,
          requested_documents_note:
            nextStatus === 'additional_info_required'
              ? requestedDocumentsNote.trim()
              : targetApp.requested_documents_note ?? null,
          reviewed_by: 'admin-demo-01',
          reviewed_at: now,
          updated_at: now,
        };

        const newHistoryEntry: DoctorApplicationHistory = {
          id: `hist-demo-${Date.now()}`,
          application_id: targetApp.id,
          doctor_id: targetApp.doctor_id,
          actor_id: 'admin-demo-01',
          previous_status: targetApp.status,
          new_status: nextStatus,
          reason:
            nextStatus === 'rejected'
              ? rejectionReason.trim()
              : nextStatus === 'additional_info_required'
                ? requestedDocumentsNote.trim()
                : verificationNotes.trim() || null,
          notes: verificationNotes.trim() || null,
          created_at: now,
        };

        setApplications((prev) =>
          prev.map((item) => (item.id === targetApp.id ? updated : item)),
        );
        setSelectedApp(updated);
        setHistoryItems((prev) => [newHistoryEntry, ...prev]);
        setFeedback({
          variant: 'info',
          message: `Interactive Demo State: Marked ${targetApp.profile?.full_name ?? targetApp.license_number} as "${nextStatus.replaceAll('_', ' ')}". Connect Supabase to persist changes.`,
        });
        return;
      }

      const response = await fetch('/api/admin/applications/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationId: targetApp.id,
          doctorId: targetApp.doctor_id,
          profileId: targetApp.profile_id,
          status: nextStatus,
          officialRegistryVerified,
          registryReference: registryReference.trim() || null,
          verificationNotes: verificationNotes.trim() || null,
          rejectionReason: rejectionReason.trim() || null,
          requestedDocumentsNote: requestedDocumentsNote.trim() || null,
        }),
      });

      const payload = (await response.json()) as {
        application?: DoctorApplication;
        history?: DoctorApplicationHistory[];
        error?: string;
      };

      if (!response.ok || !payload.application) {
        if (response.status === 401 || response.status === 403) {
          router.replace('/access-denied');
          return;
        }
        setDrawerError(payload.error ?? 'Failed to update application status.');
        return;
      }

      const merged: DoctorApplication = {
        ...targetApp,
        ...payload.application,
        profile: targetApp.profile,
        doctor: targetApp.doctor,
        documents: targetApp.documents,
      };

      setApplications((prev) =>
        prev.map((item) => (item.id === targetApp.id ? merged : item)),
      );
      setSelectedApp(merged);
      if (payload.history) {
        setHistoryItems(payload.history);
      }
      setFeedback({
        variant: 'success',
        message: `Application ${targetApp.license_number} updated to "${nextStatus.replaceAll('_', ' ')}". Notification & audit log recorded.`,
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleOpenDocument = async (storagePath: string, fileName: string) => {
    setDocNotice(null);
    if (isDemoMode || !configured) {
      setDocNotice(
        `Private Storage Reference (${fileName}): ${storagePath}. Signed URLs are generated from the private "doctor-documents" bucket when Supabase is configured.`,
      );
      return;
    }

    const client = createBrowserSupabaseClient();
    const res = await getDoctorDocumentSignedUrl(client, storagePath, 300);
    if (res.error || !res.data) {
      setDocNotice(res.error ?? 'Unable to generate signed document URL.');
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
  };

  const filteredApplications = applications.filter((app) => {
    const matchesStatus =
      statusFilter === 'all' || app.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesStatus;

    const hay = [
      app.profile?.full_name ?? '',
      app.profile?.email ?? '',
      app.specialty,
      app.license_number,
      app.clinic_name,
      app.council_name ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return matchesStatus && hay.includes(q);
  });

  const counts = {
    all: applications.length,
    draft: applications.filter((a) => a.status === 'draft').length,
    pending: applications.filter((a) => a.status === 'pending').length,
    under_review: applications.filter((a) => a.status === 'under_review').length,
    additional_info_required: applications.filter(
      (a) => a.status === 'additional_info_required',
    ).length,
    approved: applications.filter((a) => a.status === 'approved').length,
    rejected: applications.filter((a) => a.status === 'rejected').length,
    suspended: applications.filter((a) => a.status === 'suspended').length,
  };

  return (
    <AdminShell
      title="Doctor Verification Centre"
      subtitle="Verify physician credentials against official medical councils, inspect private storage documents, and manage onboarding."
      pendingCount={counts.pending + counts.under_review}
      isDemoMode={isDemoMode}
      adminUser={
        adminProfile
          ? { name: adminProfile.full_name, subtitle: adminProfile.email }
          : undefined
      }
      headerActions={
        <Link href="/dashboard">
          <Button variant="outline" size="sm" portal="admin">
            Back to Overview
          </Button>
        </Link>
      }
    >
      {!configured && (
        <DemoBanner
          portal="admin"
          title="Interactive Demonstration Mode"
          description="Supabase is not configured. Applications below are demonstration records — verification actions update local preview state."
        />
      )}

      {configured && authRequired && (
        <Alert variant="warning" title="Super Admin Authentication Required">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p>
              Sign in as the authorized Super Admin to review live doctor
              applications and generate signed document URLs.
            </p>
            <Link href="/login">
              <Button variant="primary" size="sm" portal="admin">
                Sign In as Super Admin
              </Button>
            </Link>
          </div>
        </Alert>
      )}

      {feedback && (
        <Alert variant={feedback.variant} onDismiss={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      {/* Status Filter Pills (All 7 Statuses) */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'all', label: `All (${counts.all})` },
            { key: 'draft', label: `Draft (${counts.draft})` },
            { key: 'pending', label: `Pending (${counts.pending})` },
            { key: 'under_review', label: `Under Review (${counts.under_review})` },
            {
              key: 'additional_info_required',
              label: `Info Required (${counts.additional_info_required})`,
            },
            { key: 'approved', label: `Approved (${counts.approved})` },
            { key: 'rejected', label: `Rejected (${counts.rejected})` },
            { key: 'suspended', label: `Suspended (${counts.suspended})` },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-purple-700 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-purple-50 hover:text-purple-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle>Submitted Applications</CardTitle>
            <CardDescription>
              Inspect credentials, verify official registration, and view
              private documents via signed URLs.
            </CardDescription>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <div className="w-full sm:w-64">
              <Input
                aria-label="Search doctor applications"
                placeholder="Search name, registration #, specialty..."
                portal="admin"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <div className="w-full sm:w-52">
              <Select
                aria-label="Filter by verification status"
                portal="admin"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'draft', label: 'Draft' },
                  { value: 'pending', label: 'Pending Review' },
                  { value: 'under_review', label: 'Under Review' },
                  {
                    value: 'additional_info_required',
                    label: 'Additional Info Required',
                  },
                  { value: 'approved', label: 'Approved' },
                  { value: 'rejected', label: 'Rejected' },
                  { value: 'suspended', label: 'Suspended' },
                ]}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading doctor applications...
            </div>
          ) : filteredApplications.length === 0 ? (
            <EmptyState
              portal="admin"
              icon={<Filter className="h-6 w-6" />}
              title="No matching applications"
              description="Try clearing your search query or selecting a different verification status filter."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  portal="admin"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                >
                  Reset Filters
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-4 font-semibold">Applicant</th>
                    <th className="py-3 pr-4 font-semibold">
                      Specialty &amp; Clinic
                    </th>
                    <th className="py-3 pr-4 font-semibold">Registration #</th>
                    <th className="py-3 pr-4 font-semibold">Documents</th>
                    <th className="py-3 pr-4 font-semibold">Status</th>
                    <th className="py-3 pr-4 font-semibold">Submitted</th>
                    <th className="py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApplications.map((app) => (
                    <tr
                      key={app.id}
                      className="hover:bg-purple-50/35 transition-colors"
                    >
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-slate-900">
                          {app.profile?.full_name ?? 'Physician Applicant'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {app.profile?.email ?? app.profile_id}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="font-medium text-slate-800">
                          {app.specialty}
                        </p>
                        <p className="text-xs text-slate-500">
                          {app.clinic_name} • {app.years_experience} yrs exp
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 font-mono text-xs text-slate-700">
                        {app.license_number}
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant="default" size="sm">
                          {app.documents?.length ?? 0} file(s)
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-4">
                        <StatusBadge status={app.status} />
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(app.submitted_at)}
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          portal="admin"
                          onClick={() => void openDrawer(app)}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Application Detail Drawer */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="application-drawer-title"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl border-l border-purple-200 flex flex-col">
            <div className="sticky top-0 z-10 bg-slate-950 text-white px-6 py-4 flex items-center justify-between border-b border-purple-900/50">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-purple-300 font-semibold">
                  Physician Verification Review
                </p>
                <h2
                  id="application-drawer-title"
                  className="text-lg font-bold truncate"
                >
                  {selectedApp.profile?.full_name ?? 'Physician Applicant'}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close application details"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <StatusBadge status={selectedApp.status} />
                  {selectedApp.official_registry_verified && (
                    <Badge variant="success" size="sm" dot>
                      Registry Verified
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-slate-500">
                  Submitted {formatDateTime(selectedApp.submitted_at)}
                </span>
              </div>

              {drawerError && (
                <Alert
                  variant="error"
                  title="Verification Action Blocked"
                  onDismiss={() => setDrawerError(null)}
                >
                  {drawerError}
                </Alert>
              )}

              {/* Full Professional & Personal Info */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Medical Specialty</p>
                  <p className="font-semibold text-slate-900">
                    {selectedApp.specialty}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Registration / License #</p>
                  <p className="font-mono font-semibold text-slate-900">
                    {selectedApp.license_number}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Medical Degree</p>
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5 text-purple-700 shrink-0" />
                    <span>
                      {selectedApp.medical_degree ??
                        selectedApp.doctor?.medical_degree ??
                        '—'}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">
                    University &amp; Graduation Year
                  </p>
                  <p className="font-medium text-slate-900">
                    {selectedApp.university ??
                      selectedApp.doctor?.university ??
                      '—'}
                    {(selectedApp.graduation_year ??
                      selectedApp.doctor?.graduation_year) &&
                      ` (${selectedApp.graduation_year ?? selectedApp.doctor?.graduation_year})`}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Medical Council / NMC</p>
                  <p className="font-medium text-slate-900">
                    {selectedApp.council_name ??
                      selectedApp.doctor?.council_name ??
                      '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">
                    Council Registration Details
                  </p>
                  <p className="text-slate-800">
                    {selectedApp.council_registration_details ??
                      selectedApp.doctor?.council_registration_details ??
                      '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Clinic / Hospital</p>
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-purple-700 shrink-0" />
                    <span>{selectedApp.clinic_name}</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Clinic Address</p>
                  <p className="text-slate-800">
                    {selectedApp.clinic_address ??
                      selectedApp.doctor?.clinic_address ??
                      '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">
                    Experience &amp; Consultation Fee
                  </p>
                  <p className="font-medium text-slate-900">
                    {selectedApp.years_experience} years
                    {selectedApp.doctor?.consultation_fee != null
                      ? ` • $${selectedApp.doctor.consultation_fee}`
                      : ''}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Contact &amp; DOB</p>
                  <p className="text-slate-800 truncate">
                    {selectedApp.profile?.email ?? '—'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {selectedApp.profile?.phone ?? 'No phone'} • DOB:{' '}
                    {selectedApp.date_of_birth ??
                      selectedApp.doctor?.date_of_birth ??
                      '—'}
                  </p>
                </div>
                {selectedApp.doctor?.bio && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">Professional Bio</p>
                    <p className="text-slate-700 text-xs leading-relaxed mt-0.5">
                      {selectedApp.doctor.bio}
                    </p>
                  </div>
                )}
              </div>

              {/* Private Document References (Signed URLs Only) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-purple-700" />
                    Private Verification Documents
                  </h3>
                  <Badge variant="purple" size="sm">
                    Signed URLs (300s)
                  </Badge>
                </div>

                {docNotice && (
                  <Alert variant="info" onDismiss={() => setDocNotice(null)}>
                    {docNotice}
                  </Alert>
                )}

                {selectedApp.documents && selectedApp.documents.length > 0 ? (
                  <div className="space-y-2.5">
                    {selectedApp.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex items-start gap-3">
                          <div className="h-9 w-9 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {doc.file_name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {getDocumentTypeLabel(doc.document_type)} •{' '}
                              {formatFileSize(doc.file_size_bytes)}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                              {doc.storage_path}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="outline"
                          size="sm"
                          portal="admin"
                          onClick={() =>
                            void handleOpenDocument(doc.storage_path, doc.file_name)
                          }
                          rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                        >
                          {isDemoMode ? 'Ref' : 'View Signed'}
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 rounded-lg border border-dashed border-slate-200 p-4 text-center">
                    No documents attached to this application.
                  </p>
                )}
              </div>

              {/* Official Registry Verification Checklist */}
              <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4 space-y-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-purple-700 shrink-0 mt-0.5" />
                  <p className="text-xs text-purple-950">
                    <strong>Human Verification Required:</strong> AI tools or
                    uploaded PDFs alone are not proof of medical registration.
                    Cross-check credentials directly against official State
                    Medical Council / NMC records before approving.
                  </p>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer text-sm text-slate-900">
                  <input
                    type="checkbox"
                    checked={officialRegistryVerified}
                    onChange={(e) =>
                      setOfficialRegistryVerified(e.target.checked)
                    }
                    className="mt-1 h-4 w-4 rounded border-purple-400 text-purple-700 focus:ring-purple-600"
                  />
                  <span className="font-medium">
                    I have verified this physician&apos;s license and identity
                    against official medical council / registry records.
                  </span>
                </label>

                <Input
                  label="Official Registry / Council Reference ID"
                  placeholder="e.g., NMC-VER-2026-99412"
                  portal="admin"
                  value={registryReference}
                  onChange={(e) => setRegistryReference(e.target.value)}
                />

                <Textarea
                  label="Verification Notes"
                  placeholder="Internal verification observations and council lookup details..."
                  portal="admin"
                  rows={2}
                  value={verificationNotes}
                  onChange={(e) => setVerificationNotes(e.target.value)}
                />

                <Textarea
                  label="Requested Additional Documents Note (required for Request Docs)"
                  placeholder="Specify missing certificates, clearer scans, or council letters..."
                  portal="admin"
                  rows={2}
                  value={requestedDocumentsNote}
                  onChange={(e) => setRequestedDocumentsNote(e.target.value)}
                />

                <Textarea
                  label="Rejection Reason (required for Reject)"
                  placeholder="Provide clear reason for rejection..."
                  portal="admin"
                  rows={2}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                />
              </div>

              {/* Application History Timeline */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <History className="h-4 w-4 text-purple-700" />
                  Application History Timeline
                </h3>

                {historyLoading ? (
                  <p className="text-xs text-slate-500">Loading history...</p>
                ) : historyItems.length === 0 ? (
                  <p className="text-xs text-slate-500 rounded-lg border border-dashed border-slate-200 p-3">
                    No status transitions recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {historyItems.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {entry.previous_status && (
                              <>
                                <StatusBadge status={entry.previous_status} />
                                <span className="text-slate-400">→</span>
                              </>
                            )}
                            <StatusBadge status={entry.new_status} />
                          </div>
                          <span className="text-slate-500">
                            {formatDateTime(entry.created_at)}
                          </span>
                        </div>
                        {entry.reason && (
                          <p className="text-slate-700">{entry.reason}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Action Footer */}
            <div className="sticky bottom-0 bg-slate-50 border-t border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  loading={actionLoading === 'rejected'}
                  disabled={actionLoading !== null}
                  onClick={() => void handleStatusUpdate(selectedApp, 'rejected')}
                  leftIcon={<XCircle className="h-4 w-4" />}
                >
                  Reject
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  portal="admin"
                  loading={actionLoading === 'suspended'}
                  disabled={actionLoading !== null}
                  onClick={() => void handleStatusUpdate(selectedApp, 'suspended')}
                  leftIcon={<Ban className="h-4 w-4" />}
                >
                  Suspend
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  portal="admin"
                  loading={actionLoading === 'under_review'}
                  disabled={actionLoading !== null}
                  onClick={() =>
                    void handleStatusUpdate(selectedApp, 'under_review')
                  }
                  leftIcon={<Clock className="h-4 w-4" />}
                >
                  Under Review
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  portal="admin"
                  loading={actionLoading === 'additional_info_required'}
                  disabled={actionLoading !== null}
                  onClick={() =>
                    void handleStatusUpdate(
                      selectedApp,
                      'additional_info_required',
                    )
                  }
                  leftIcon={<FilePlus2 className="h-4 w-4" />}
                >
                  Request Docs
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  portal="admin"
                  loading={actionLoading === 'approved'}
                  disabled={actionLoading !== null}
                  onClick={() => void handleStatusUpdate(selectedApp, 'approved')}
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                >
                  Approve
                </Button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </AdminShell>
  );
}
