'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Bell,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  FileBadge,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  X,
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
  EmptyState,
  Input,
  PortalSidebar,
  StatCard,
  StatusBadge,
} from '@mediconnect/shared-ui';
import type {
  Appointment,
  AppointmentStatus,
  Doctor,
  Notification,
  Profile,
} from '@mediconnect/shared-types';
import {
  formatDate,
  formatDateTime,
  formatTime,
  getVerificationStatusMeta,
  isSupabaseConfigured,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getCurrentProfile,
  getDoctorByProfileId,
  listAppointmentsForDoctor,
  listNotifications,
  markNotificationRead,
  signOut,
  updateAppointmentStatus,
} from '@mediconnect/supabase';

interface DemoAppointmentRow {
  id: string;
  patientName: string;
  patientEmail: string;
  scheduledAt: string;
  durationMinutes: number;
  status: AppointmentStatus;
  reason: string;
  notes: string;
}

const DEMO_DOCTOR: Doctor = {
  id: 'demo-doc-001',
  profile_id: 'demo-profile-001',
  specialty: 'Internal Medicine',
  license_number: 'MD-849201-CA',
  years_experience: 9,
  clinic_name: 'Mercy General Clinical Center',
  bio: 'Board-certified internist focused on preventive medicine, cardiometabolic care, and coordinated telehealth.',
  consultation_fee: 150,
  verification_status: 'approved',
  is_accepting_patients: true,
  verified_at: '2026-12-15T10:00:00Z',
  created_at: '2026-12-10T08:00:00Z',
  updated_at: '2026-12-15T10:00:00Z',
  profile: {
    id: 'demo-profile-001',
    email: 'dr.vance@mercyclinical.org',
    full_name: 'Dr. Elena Vance, MD',
    role: 'doctor',
    created_at: '2026-12-10T08:00:00Z',
    updated_at: '2026-12-15T10:00:00Z',
  },
};

const DEMO_APPOINTMENTS: DemoAppointmentRow[] = [
  {
    id: 'apt-demo-1',
    patientName: 'Maya Lin',
    patientEmail: 'maya.lin@example.com',
    scheduledAt: '2026-12-19T09:30:00Z',
    durationMinutes: 30,
    status: 'scheduled',
    reason: 'Annual preventive metabolic panel review & blood pressure check',
    notes: 'Patient requested morning telehealth slot; fasting labs attached.',
  },
  {
    id: 'apt-demo-2',
    patientName: 'Marcus Holloway',
    patientEmail: 'm.holloway@example.com',
    scheduledAt: '2026-12-19T11:00:00Z',
    durationMinutes: 45,
    status: 'confirmed',
    reason: 'Persistent seasonal asthma follow-up and inhaler titration',
    notes: 'Confirmed by care coordinator.',
  },
  {
    id: 'apt-demo-3',
    patientName: 'Priya Nair',
    patientEmail: 'priya.nair@example.com',
    scheduledAt: '2026-12-19T14:15:00Z',
    durationMinutes: 30,
    status: 'scheduled',
    reason: 'Post-travel fatigue & thyroid screening consultation',
    notes: 'First-time visit with MediConnect AI.',
  },
  {
    id: 'apt-demo-4',
    patientName: 'David Okafor',
    patientEmail: 'david.okafor@example.com',
    scheduledAt: '2026-12-18T15:00:00Z',
    durationMinutes: 30,
    status: 'completed',
    reason: 'Hypertension medication adherence check-in',
    notes: 'BP stabilized at 118/76 mmHg. Continue current regimen.',
  },
];

function mapSupabaseAppointment(apt: Appointment): DemoAppointmentRow {
  return {
    id: apt.id,
    patientName: apt.patient?.profile?.full_name ?? 'Registered Patient',
    patientEmail: apt.patient?.profile?.email ?? 'Patient ID: ' + apt.patient_id.slice(0, 8),
    scheduledAt: apt.scheduled_at,
    durationMinutes: apt.duration_minutes,
    status: apt.status,
    reason: apt.reason ?? 'General clinical consultation',
    notes: apt.notes ?? 'No additional clinical notes recorded.',
  };
}

export default function DoctorDashboardPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [loading, setLoading] = React.useState(configured);
  const [isDemo, setIsDemo] = React.useState(!configured);
  const [profile, setProfile] = React.useState<Profile | null>(
    configured ? null : (DEMO_DOCTOR.profile ?? null),
  );
  const [doctor, setDoctor] = React.useState<Doctor>(DEMO_DOCTOR);
  const [appointments, setAppointments] =
    React.useState<DemoAppointmentRow[]>(DEMO_APPOINTMENTS);
  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<
    'all' | AppointmentStatus
  >('all');

  const [selectedAppointment, setSelectedAppointment] =
    React.useState<DemoAppointmentRow | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    React.useState<DemoAppointmentRow | null>(null);
  const [rescheduleDateTime, setRescheduleDateTime] = React.useState('');

  const [actionMessage, setActionMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [signingOut, setSigningOut] = React.useState(false);

  React.useEffect(() => {
    let active = true;

    async function loadDashboard() {
      if (!configured) {
        setIsDemo(true);
        setLoading(false);
        return;
      }

      try {
        const client = createBrowserSupabaseClient();
        const profileRes = await getCurrentProfile(client);

        if (!active) return;

        if (profileRes.error || !profileRes.data) {
          setIsDemo(true);
          setDoctor(DEMO_DOCTOR);
          setProfile(DEMO_DOCTOR.profile ?? null);
          setAppointments(DEMO_APPOINTMENTS);
          return;
        }

        const docRes = await getDoctorByProfileId(client, profileRes.data.id);
        if (!active) return;

        if (docRes.error || !docRes.data) {
          setIsDemo(true);
          setProfile(profileRes.data);
          setDoctor({ ...DEMO_DOCTOR, profile: profileRes.data });
          setAppointments(DEMO_APPOINTMENTS);
          return;
        }

        setProfile(profileRes.data);
        setDoctor(docRes.data);

        const [aptRes, notifRes] = await Promise.all([
          listAppointmentsForDoctor(client, docRes.data.id),
          listNotifications(client, profileRes.data.id),
        ]);
        if (!active) return;

        if (notifRes.data) {
          setNotifications(notifRes.data);
        }

        if (aptRes.error || !aptRes.data || aptRes.data.length === 0) {
          setIsDemo(true);
          setAppointments(DEMO_APPOINTMENTS);
        } else {
          setIsDemo(false);
          setAppointments(aptRes.data.map(mapSupabaseAppointment));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [configured]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      if (configured && !isDemo) {
        const client = createBrowserSupabaseClient();
        await signOut(client);
      }
      router.push('/');
    } finally {
      setSigningOut(false);
    }
  }

  async function handleApproveAppointment(id: string) {
    setError(null);
    if (configured && !isDemo) {
      const client = createBrowserSupabaseClient();
      const res = await updateAppointmentStatus(client, id, 'confirmed');
      if (res.error) {
        setError(res.error);
        return;
      }
    }

    setAppointments((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: 'confirmed' } : item,
      ),
    );
    if (selectedAppointment?.id === id) {
      setSelectedAppointment((prev) =>
        prev ? { ...prev, status: 'confirmed' } : null,
      );
    }
    setActionMessage('Appointment confirmed.');
  }

  async function handleCancelAppointment(id: string) {
    setError(null);
    if (configured && !isDemo) {
      const client = createBrowserSupabaseClient();
      const res = await updateAppointmentStatus(client, id, 'cancelled');
      if (res.error) {
        setError(res.error);
        return;
      }
    }

    setAppointments((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: 'cancelled' } : item,
      ),
    );
    if (selectedAppointment?.id === id) {
      setSelectedAppointment((prev) =>
        prev ? { ...prev, status: 'cancelled' } : null,
      );
    }
    setActionMessage('Appointment marked as cancelled.');
  }

  function openRescheduleModal(apt: DemoAppointmentRow) {
    setRescheduleTarget(apt);
    const isoLocal = new Date(apt.scheduledAt).toISOString().slice(0, 16);
    setRescheduleDateTime(isoLocal);
  }

  function handleSaveReschedule(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleDateTime) return;

    const updatedIso = new Date(rescheduleDateTime).toISOString();
    setAppointments((prev) =>
      prev.map((item) =>
        item.id === rescheduleTarget.id
          ? { ...item, scheduledAt: updatedIso, status: 'scheduled' }
          : item,
      ),
    );
    if (selectedAppointment?.id === rescheduleTarget.id) {
      setSelectedAppointment((prev) =>
        prev ? { ...prev, scheduledAt: updatedIso, status: 'scheduled' } : null,
      );
    }
    setActionMessage(
      `Rescheduled ${rescheduleTarget.patientName} to ${formatDateTime(updatedIso)}${isDemo ? ' (Demo State)' : ''}.`,
    );
    setRescheduleTarget(null);
  }

  async function handleMarkNotificationRead(id: string) {
    if (!configured) return;
    const client = createBrowserSupabaseClient();
    await markNotificationRead(client, id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
  }

  function handleToggleAcceptingPatients() {
    setDoctor((prev) => ({
      ...prev,
      is_accepting_patients: !prev.is_accepting_patients,
    }));
    setActionMessage(
      doctor.is_accepting_patients
        ? 'Updated availability: paused new patient requests.'
        : 'Updated availability: now accepting new patient appointments.',
    );
  }

  const filteredAppointments =
    statusFilter === 'all'
      ? appointments
      : appointments.filter((a) => a.status === statusFilter);

  const pendingCount = appointments.filter(
    (a) => a.status === 'scheduled',
  ).length;
  const confirmedCount = appointments.filter(
    (a) => a.status === 'confirmed',
  ).length;
  const completedCount = appointments.filter(
    (a) => a.status === 'completed',
  ).length;

  const displayName =
    profile?.full_name ?? doctor.profile?.full_name ?? 'Dr. Elena Vance, MD';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50/70">
      <PortalSidebar
        portal="doctor"
        brandHref="/"
        items={[
          {
            label: 'Clinical Overview',
            href: '#overview',
            icon: <LayoutDashboard className="h-4 w-4" />,
            active: true,
          },
          {
            label: 'Appointments',
            href: '#appointments',
            icon: <Calendar className="h-4 w-4" />,
            badge: pendingCount > 0 ? pendingCount : undefined,
          },
          {
            label: 'Profile & Credentials',
            href: '#profile',
            icon: <Stethoscope className="h-4 w-4" />,
          },
          {
            label: 'Verification Status',
            href: '/verification-pending',
            icon: <ShieldCheck className="h-4 w-4" />,
          },
        ]}
        user={{
          name: displayName,
          subtitle: doctor.specialty,
        }}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Clinical Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-lg font-bold text-slate-900 truncate">
              Doctor Clinical Dashboard
            </h1>
            <StatusBadge status={doctor.verification_status} dot size="sm" />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link href="/verification-pending">
              <Button variant="outline" size="sm" portal="doctor">
                Verification Tracker
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              portal="doctor"
              onClick={handleSignOut}
              loading={signingOut}
              leftIcon={<LogOut className="h-4 w-4" />}
            >
              Sign Out
            </Button>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
          {/* Verification Status Banner */}
          {doctor.verification_status !== 'approved' ? (
            <Alert
              variant={
                doctor.verification_status === 'rejected' ||
                doctor.verification_status === 'suspended'
                  ? 'error'
                  : 'warning'
              }
              title={`Verification Status: ${getVerificationStatusMeta(doctor.verification_status).label}`}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  {doctor.verification_status === 'additional_info_required'
                    ? 'An administrator requested additional verification documents. Please upload them in the Verification Tracker.'
                    : doctor.verification_status === 'rejected'
                      ? 'Your practitioner application was rejected. Inspect reviewer notes in the Verification Tracker.'
                      : doctor.verification_status === 'suspended'
                        ? 'Your practitioner account is suspended pending administrative review.'
                        : 'Patient bookings are enabled after an authorized administrator verifies your credentials.'}
                </span>
                <Link href="/verification-pending">
                  <Button variant="outline" size="sm" portal="doctor">
                    View Tracker
                  </Button>
                </Link>
              </div>
            </Alert>
          ) : (
            <div className="flex flex-col gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>
                  <strong>Verified Practitioner:</strong> Your medical license (
                  <code className="font-mono text-xs">
                    {doctor.license_number}
                  </code>
                  ) is active and verified.
                </span>
              </div>
              <Badge variant="success" size="sm">
                {doctor.is_accepting_patients
                  ? 'Accepting Patients'
                  : 'Paused Bookings'}
              </Badge>
            </div>
          )}

          {isDemo && (
            <DemoBanner
              portal="doctor"
              title="Demonstration Data Active"
              description={
                configured
                  ? 'Showing demonstration clinical appointments because no live doctor appointments were found for this session.'
                  : 'Supabase is not configured. Appointments and profile stats below use clearly labeled Demonstration Data.'
              }
              action={
                <Link href="/register">
                  <Button variant="outline" size="sm" portal="doctor">
                    Doctor Registration
                  </Button>
                </Link>
              }
            />
          )}

          {error && (
            <Alert
              variant="error"
              title="Action Error"
              onDismiss={() => setError(null)}
            >
              {error}
            </Alert>
          )}

          {actionMessage && (
            <Alert
              variant="success"
              onDismiss={() => setActionMessage(null)}
            >
              {actionMessage}
            </Alert>
          )}

          {/* Clinical Stat Cards */}
          <section
            id="overview"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <StatCard
              portal="doctor"
              label="Total Appointments"
              value={appointments.length}
              subtitle="Current clinical queue"
              icon={<Calendar className="h-5 w-5" />}
              isDemo={isDemo}
            />
            <StatCard
              portal="doctor"
              label="Pending Approvals"
              value={pendingCount}
              subtitle="Awaiting clinician confirmation"
              icon={<Clock className="h-5 w-5" />}
              trend={pendingCount > 0 ? 'Action needed' : 'All caught up'}
              trendDirection={pendingCount > 0 ? 'neutral' : 'up'}
              isDemo={isDemo}
            />
            <StatCard
              portal="doctor"
              label="Confirmed Consultations"
              value={confirmedCount}
              subtitle="Ready for consultation"
              icon={<UserCheck className="h-5 w-5" />}
              isDemo={isDemo}
            />
            <StatCard
              portal="doctor"
              label="Completed Visits"
              value={completedCount}
              subtitle={`${doctor.years_experience} yrs clinical exp.`}
              icon={<Activity className="h-5 w-5" />}
              isDemo={isDemo}
            />
          </section>

          {/* Main Grid: Appointments + Profile Summary */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Appointment Management */}
            <section id="appointments" className="lg:col-span-8">
              <Card>
                <CardHeader className="space-y-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Users className="h-5 w-5 text-emerald-600" />
                        Appointment Management
                      </CardTitle>
                      <CardDescription>
                        Approve, reschedule, or inspect patient consultation
                        details.
                      </CardDescription>
                    </div>
                    {isDemo && (
                      <Badge variant="warning" size="sm">
                        Demonstration Data
                      </Badge>
                    )}
                  </div>

                  {/* Filter Tabs */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        'all',
                        'scheduled',
                        'confirmed',
                        'completed',
                        'cancelled',
                      ] as const
                    ).map((filterKey) => (
                      <Button
                        key={filterKey}
                        size="sm"
                        portal="doctor"
                        variant={
                          statusFilter === filterKey ? 'primary' : 'outline'
                        }
                        onClick={() => setStatusFilter(filterKey)}
                      >
                        {filterKey === 'all'
                          ? 'All'
                          : filterKey.charAt(0).toUpperCase() +
                            filterKey.slice(1)}
                      </Button>
                    ))}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {loading ? (
                    <p className="py-6 text-center text-sm text-slate-500">
                      Loading clinical schedule...
                    </p>
                  ) : filteredAppointments.length === 0 ? (
                    <EmptyState
                      portal="doctor"
                      icon={<Calendar className="h-6 w-6" />}
                      title="No appointments in this filter"
                      description="Select another status filter to view other scheduled or confirmed consultations."
                      action={
                        <Button
                          variant="outline"
                          size="sm"
                          portal="doctor"
                          onClick={() => setStatusFilter('all')}
                        >
                          Show All Appointments
                        </Button>
                      }
                    />
                  ) : (
                    filteredAppointments.map((apt) => (
                      <div
                        key={apt.id}
                        className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-200 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900">
                              {apt.patientName}
                            </p>
                            <StatusBadge status={apt.status} size="sm" dot />
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-1">
                            {apt.reason}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                              {formatDate(apt.scheduledAt)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-emerald-600" />
                              {formatTime(apt.scheduledAt)} ({apt.durationMinutes}{' '}
                              min)
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {apt.status === 'scheduled' && (
                            <Button
                              variant="primary"
                              size="sm"
                              portal="doctor"
                              onClick={() => handleApproveAppointment(apt.id)}
                              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            >
                              Approve
                            </Button>
                          )}
                          {apt.status !== 'completed' &&
                            apt.status !== 'cancelled' && (
                              <Button
                                variant="outline"
                                size="sm"
                                portal="doctor"
                                onClick={() => openRescheduleModal(apt)}
                                leftIcon={
                                  <CalendarClock className="h-3.5 w-3.5" />
                                }
                              >
                                Reschedule
                              </Button>
                            )}
                          <Button
                            variant="ghost"
                            size="sm"
                            portal="doctor"
                            onClick={() => setSelectedAppointment(apt)}
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            View Details
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </section>

            {/* Professional Profile Summary Card */}
            <section id="profile" className="lg:col-span-4 space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Stethoscope className="h-5 w-5 text-emerald-600" />
                        Professional Profile
                      </CardTitle>
                      <CardDescription>
                        Verified clinical credentials
                      </CardDescription>
                    </div>
                    <StatusBadge status={doctor.verification_status} size="sm" />
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {displayName}
                    </p>
                    <p className="text-sm font-medium text-emerald-700">
                      {doctor.specialty}
                    </p>
                  </div>

                  <dl className="space-y-2.5 border-t border-slate-100 pt-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-slate-500">
                        <FileBadge className="h-3.5 w-3.5" />
                        License No.
                      </dt>
                      <dd className="font-mono font-semibold text-slate-800">
                        {doctor.license_number}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-slate-500">
                        <Building2 className="h-3.5 w-3.5" />
                        Affiliation
                      </dt>
                      <dd className="font-medium text-slate-800 text-right">
                        {doctor.clinic_name ?? 'Independent Practice'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        Experience
                      </dt>
                      <dd className="font-medium text-slate-800">
                        {doctor.years_experience} years
                      </dd>
                    </div>
                  </dl>

                  {doctor.bio && (
                    <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                      {doctor.bio}
                    </p>
                  )}

                  <div className="space-y-2 pt-1">
                    <Button
                      variant={
                        doctor.is_accepting_patients ? 'outline' : 'primary'
                      }
                      portal="doctor"
                      size="sm"
                      fullWidth
                      onClick={handleToggleAcceptingPatients}
                    >
                      {doctor.is_accepting_patients
                        ? 'Pause New Patient Requests'
                        : 'Resume Accepting Patients'}
                    </Button>
                    <Link href="/verification-pending" className="block">
                      <Button
                        variant="ghost"
                        portal="doctor"
                        size="sm"
                        fullWidth
                      >
                        View Verification Documents
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Bell className="h-4 w-4 text-emerald-600" />
                    Notifications
                  </CardTitle>
                  <CardDescription>
                    Verification &amp; clinical updates
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No new notifications for this session.
                    </p>
                  ) : (
                    notifications.slice(0, 5).map((notif) => (
                      <div
                        key={notif.id}
                        className={`rounded-lg border p-3 text-xs space-y-1 ${
                          notif.is_read
                            ? 'border-slate-100 bg-slate-50/70 text-slate-600'
                            : 'border-emerald-200 bg-emerald-50/50 text-slate-900'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold">{notif.title}</p>
                          {!notif.is_read && (
                            <button
                              type="button"
                              onClick={() =>
                                handleMarkNotificationRead(notif.id)
                              }
                              className="text-[11px] font-medium text-emerald-700 hover:underline shrink-0 cursor-pointer"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                        <p className="text-slate-600">{notif.message}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </section>
          </div>
        </main>
      </div>

      {/* Appointment Details Modal */}
      {selectedAppointment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="apt-details-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="apt-details-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Consultation Details
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedAppointment.patientName} ·{' '}
                  {selectedAppointment.patientEmail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAppointment(null)}
                aria-label="Close appointment details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <StatusBadge status={selectedAppointment.status} dot />
              <span className="text-xs text-slate-500">
                {formatDateTime(selectedAppointment.scheduledAt)} (
                {selectedAppointment.durationMinutes} min)
              </span>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Reason for Visit
                </p>
                <p className="mt-1 text-slate-800">
                  {selectedAppointment.reason}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Clinical Notes
                </p>
                <p className="mt-1 text-slate-700">
                  {selectedAppointment.notes}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {selectedAppointment.status === 'scheduled' && (
                <Button
                  variant="primary"
                  size="sm"
                  portal="doctor"
                  onClick={() =>
                    handleApproveAppointment(selectedAppointment.id)
                  }
                >
                  Approve Appointment
                </Button>
              )}
              {selectedAppointment.status !== 'completed' &&
                selectedAppointment.status !== 'cancelled' && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      portal="doctor"
                      onClick={() => {
                        const target = selectedAppointment;
                        setSelectedAppointment(null);
                        openRescheduleModal(target);
                      }}
                    >
                      Reschedule
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        handleCancelAppointment(selectedAppointment.id)
                      }
                    >
                      Cancel Visit
                    </Button>
                  </>
                )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedAppointment(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <form
            onSubmit={handleSaveReschedule}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="reschedule-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Reschedule Appointment
                </h2>
                <p className="text-xs text-slate-500">
                  Patient: {rescheduleTarget.patientName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                aria-label="Close reschedule dialog"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <Input
              id="reschedule-datetime"
              type="datetime-local"
              label="New Date & Time"
              portal="doctor"
              value={rescheduleDateTime}
              onChange={(e) => setRescheduleDateTime(e.target.value)}
              required
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setRescheduleTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" portal="doctor">
                Save New Time
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
