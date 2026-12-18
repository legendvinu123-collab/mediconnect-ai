'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DoctorApplication,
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
  listDoctorApplications,
  signOut,
} from '@mediconnect/supabase';
import { AdminShell } from '@/components/AdminShell';
import { DEMO_APPLICATIONS } from '@/lib/demo-data';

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
  const [reviewerNotes, setReviewerNotes] = React.useState('');
  const [actionLoading, setActionLoading] =
    React.useState<DoctorVerificationStatus | null>(null);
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
  }, [configured]);

  React.useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const openDrawer = (app: DoctorApplication) => {
    setSelectedApp(app);
    setReviewerNotes(app.reviewer_notes ?? '');
    setDocNotice(null);
  };

  const closeDrawer = () => {
    setSelectedApp(null);
    setReviewerNotes('');
    setDocNotice(null);
  };

  const handleStatusUpdate = async (
    targetApp: DoctorApplication,
    nextStatus: DoctorVerificationStatus,
  ) => {
    setActionLoading(nextStatus);
    setFeedback(null);

    try {
      if (isDemoMode || !configured || !adminProfile) {
        const now = new Date().toISOString();
        const updated: DoctorApplication = {
          ...targetApp,
          status: nextStatus,
          reviewer_notes: reviewerNotes.trim() || targetApp.reviewer_notes || null,
          reviewed_by: 'admin-demo-01',
          reviewed_at: now,
          updated_at: now,
        };

        setApplications((prev) =>
          prev.map((item) => (item.id === targetApp.id ? updated : item)),
        );
        setSelectedApp(updated);
        setFeedback({
          variant: 'info',
          message: `Interactive Demo State: Marked ${targetApp.profile?.full_name ?? targetApp.license_number} as "${nextStatus.replace('_', ' ')}". Connect Supabase to persist changes.`,
        });
        return;
      }

      const response = await fetch('/api/admin/applications/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationId: targetApp.id,
          doctorId: targetApp.doctor_id,
          status: nextStatus,
          reviewerNotes: reviewerNotes.trim() || null,
        }),
      });

      const payload = (await response.json()) as {
        application?: DoctorApplication;
        error?: string;
      };

      if (!response.ok || !payload.application) {
        if (response.status === 401 || response.status === 403) {
          router.replace('/access-denied');
          return;
        }
        setFeedback({
          variant: 'error',
          message: payload.error ?? 'Failed to update application status.',
        });
        return;
      }

      const merged: DoctorApplication = {
        ...targetApp,
        ...payload.application,
        profile: targetApp.profile,
        documents: targetApp.documents,
      };

      setApplications((prev) =>
        prev.map((item) => (item.id === targetApp.id ? merged : item)),
      );
      setSelectedApp(merged);
      setFeedback({
        variant: 'success',
        message: `Application ${targetApp.license_number} updated to "${nextStatus.replace('_', ' ')}".`,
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
    ]
      .join(' ')
      .toLowerCase();
    return matchesStatus && hay.includes(q);
  });

  const counts = {
    all: applications.length,
    pending: applications.filter((a) => a.status === 'pending').length,
    under_review: applications.filter((a) => a.status === 'under_review').length,
    approved: applications.filter((a) => a.status === 'approved').length,
    rejected: applications.filter((a) => a.status === 'rejected').length,
  };

  return (
    <AdminShell
      title="Doctor Application Management"
      subtitle="Verify physician credentials, inspect private storage documents, and approve or reject onboarding."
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
          description="Supabase is not configured. Applications below are demonstration records — Approve, Reject, and Request Review update local preview state."
        />
      )}

      {configured && authRequired && (
        <Alert variant="warning" title="Admin Authentication Required for Live Writes">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p>
              Sign in as an administrator to review live doctor applications and
              generate signed document URLs.
            </p>
            <Link href="/login">
              <Button variant="primary" size="sm" portal="admin">
                Sign In as Admin
              </Button>
            </Link>
          </div>
        </Alert>
      )}

      {feedback && (
        <Alert
          variant={feedback.variant}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.message}
        </Alert>
      )}

      {/* Quick Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'all', label: `All (${counts.all})` },
            { key: 'pending', label: `Pending (${counts.pending})` },
            { key: 'under_review', label: `Under Review (${counts.under_review})` },
            { key: 'approved', label: `Approved (${counts.approved})` },
            { key: 'rejected', label: `Rejected (${counts.rejected})` },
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
              Select any application to inspect credentials, reviewer notes, and
              private verification documents.
            </CardDescription>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <div className="w-full sm:w-64">
              <Input
                aria-label="Search doctor applications"
                placeholder="Search name, license, specialty..."
                portal="admin"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <div className="w-full sm:w-44">
              <Select
                aria-label="Filter by verification status"
                portal="admin"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'under_review', label: 'Under Review' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'rejected', label: 'Rejected' },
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
                    <th className="py-3 pr-4 font-semibold">Specialty &amp; Clinic</th>
                    <th className="py-3 pr-4 font-semibold">License #</th>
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
                        <p className="font-medium text-slate-800">{app.specialty}</p>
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
                          onClick={() => openDrawer(app)}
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
          <aside className="relative z-10 w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl border-l border-purple-200 flex flex-col">
            <div className="sticky top-0 z-10 bg-slate-950 text-white px-6 py-4 flex items-center justify-between border-b border-purple-900/50">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-purple-300 font-semibold">
                  Credential Review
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
                <StatusBadge status={selectedApp.status} />
                <span className="text-xs text-slate-500">
                  Submitted {formatDateTime(selectedApp.submitted_at)}
                </span>
              </div>

              {/* Credentials Summary */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Medical Specialty</p>
                  <p className="font-semibold text-slate-900">
                    {selectedApp.specialty}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">License Number</p>
                  <p className="font-mono font-semibold text-slate-900">
                    {selectedApp.license_number}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Experience</p>
                  <p className="font-semibold text-slate-900">
                    {selectedApp.years_experience} years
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
                  <p className="text-xs text-slate-500">Email</p>
                  <p className="text-slate-800 truncate">
                    {selectedApp.profile?.email ?? '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Phone</p>
                  <p className="text-slate-800">
                    {selectedApp.profile?.phone ?? '—'}
                  </p>
                </div>
              </div>

              {/* Private Document References */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-purple-700" />
                    Private Verification Documents
                  </h3>
                  <Badge variant="purple" size="sm">
                    doctor-documents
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
                          {isDemoMode ? 'Ref' : 'Open'}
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

              {/* Reviewer Notes */}
              <Textarea
                label="Reviewer Notes"
                placeholder="Record license verification notes, missing document requests, or rejection reason..."
                portal="admin"
                rows={3}
                value={reviewerNotes}
                onChange={(e) => setReviewerNotes(e.target.value)}
                helperText="Notes are stored on the application record for auditability."
              />
            </div>

            {/* Action Footer */}
            <div className="sticky bottom-0 bg-slate-50 border-t border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-2.5">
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

              <div className="flex items-center gap-2.5">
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
                  Request Review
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
