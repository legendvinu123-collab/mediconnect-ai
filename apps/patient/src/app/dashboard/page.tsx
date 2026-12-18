'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Bot,
  Calendar,
  CalendarPlus,
  Clock,
  Eye,
  HeartPulse,
  Info,
  LogIn,
  PhoneCall,
  Search,
  ShieldAlert,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import type { Appointment, Doctor, Patient, Profile } from '@mediconnect/shared-types';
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
  PortalNavbar,
  Select,
  StatCard,
  StatusBadge,
  Textarea,
} from '@mediconnect/shared-ui';
import {
  formatDateTime,
  isSupabaseConfigured,
} from '@mediconnect/shared-utils';
import {
  createAppointment,
  createBrowserSupabaseClient,
  getCurrentProfile,
  getPatientByProfileId,
  getVerifiedDoctors,
  listAppointmentsForPatient,
  signOut,
  updateAppointmentStatus,
} from '@mediconnect/supabase';
import {
  AI_PREVIEW_SAMPLES,
  DEMO_APPOINTMENTS,
  mapVerifiedDoctorToCard,
  type DemoAppointmentCard,
  type VerifiedDoctorCard,
} from '@/lib/demo-data';

function getInitials(name: string): string {
  const cleaned = name.replace(/^dr\.\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? 'DR').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export default function PatientDashboardPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [loading, setLoading] = React.useState(true);
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [patient, setPatient] = React.useState<Patient | null>(null);
  const [doctors, setDoctors] = React.useState<VerifiedDoctorCard[]>([]);
  const [appointments, setAppointments] =
    React.useState<DemoAppointmentCard[]>(DEMO_APPOINTMENTS);
  const [usingDemoAppointments, setUsingDemoAppointments] = React.useState(true);
  const [statusFeedback, setStatusFeedback] = React.useState<{
    variant: 'info' | 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  // Doctor discovery filters
  const [searchQuery, setSearchQuery] = React.useState('');
  const [specialtyFilter, setSpecialtyFilter] = React.useState('all');

  // Booking modal state
  const [bookingOpen, setBookingOpen] = React.useState(false);
  const [bookingDoctorId, setBookingDoctorId] = React.useState('');
  const [bookingDateTime, setBookingDateTime] = React.useState(() => {
    const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  });
  const [bookingReason, setBookingReason] = React.useState('');
  const [bookingSubmitting, setBookingSubmitting] = React.useState(false);

  // Appointment detail modal state
  const [selectedAppointment, setSelectedAppointment] =
    React.useState<DemoAppointmentCard | null>(null);

  // AI Assistant Phase 1 preview state
  const [aiQuestion, setAiQuestion] = React.useState('');
  const [aiAnswer, setAiAnswer] = React.useState<string>(
    AI_PREVIEW_SAMPLES[0]?.response ?? ''
  );

  // Emergency SOS info modal state
  const [emergencyModalOpen, setEmergencyModalOpen] = React.useState(false);

  // Handle ?bookDoctor=<id> deep-link from /doctors or /doctors/[id]
  const [requestedBookDoctorId, setRequestedBookDoctorId] = React.useState<string | null>(
    null
  );

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bookDoctor = params.get('bookDoctor');
    if (bookDoctor) {
      setRequestedBookDoctorId(bookDoctor);
    }
  }, []);

  React.useEffect(() => {
    if (!requestedBookDoctorId || loading) return;
    const match = doctors.find((d) => d.id === requestedBookDoctorId);
    if (match) {
      setBookingDoctorId(match.id);
      setBookingOpen(true);
      setRequestedBookDoctorId(null);
    }
  }, [requestedBookDoctorId, doctors, loading]);

  React.useEffect(() => {
    let active = true;

    async function loadDashboard() {
      if (!configured) {
        if (active) setLoading(false);
        return;
      }

      try {
        const client = createBrowserSupabaseClient();
        const [profileRes, doctorsRes] = await Promise.all([
          getCurrentProfile(client),
          getVerifiedDoctors(client),
        ]);

        if (!active) return;

        if (doctorsRes.data) {
          const approvedActive = doctorsRes.data.filter(
            (doc: Doctor) =>
              doc.verification_status === 'approved' && doc.is_accepting_patients
          );
          const mapped = approvedActive.map((doc: Doctor) =>
            mapVerifiedDoctorToCard(doc)
          );
          setDoctors(mapped);
          setBookingDoctorId(mapped[0]?.id ?? '');
        } else {
          setDoctors([]);
        }

        if (profileRes.data) {
          setProfile(profileRes.data);

          const patientRes = await getPatientByProfileId(
            client,
            profileRes.data.id
          );

          if (!active) return;

          if (patientRes.data) {
            setPatient(patientRes.data);
            const apptRes = await listAppointmentsForPatient(client, patientRes.data.id);
            if (!active) return;
            if (apptRes.data) {
              if (apptRes.data.length > 0) {
                const mappedAppts: DemoAppointmentCard[] = apptRes.data.map(
                  (a: Appointment) => ({
                    id: a.id,
                    doctorName: a.doctor?.profile?.full_name
                      ? `Dr. ${a.doctor.profile.full_name}`
                      : 'Verified Specialist',
                    specialty: a.doctor?.specialty ?? 'General Practice',
                    clinic: a.doctor?.clinic_name ?? 'MediConnect Clinic',
                    scheduledAt: a.scheduled_at,
                    durationMinutes: a.duration_minutes,
                    status: a.status,
                    reason: a.reason ?? 'General consultation',
                    meetingUrl: a.meeting_url ?? undefined,
                    isDemo: true,
                  })
                );
                setAppointments(mappedAppts);
                setUsingDemoAppointments(false);
              } else {
                setAppointments([]);
                setUsingDemoAppointments(false);
              }
            }
          }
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
    if (!configured || !profile) {
      router.push('/login');
      return;
    }
    const client = createBrowserSupabaseClient();
    const res = await signOut(client);
    if (res.error) {
      setStatusFeedback({ variant: 'error', message: res.error });
      return;
    }
    setProfile(null);
    setPatient(null);
    setAppointments(DEMO_APPOINTMENTS);
    setUsingDemoAppointments(true);
    setStatusFeedback({
      variant: 'info',
      message: 'You have signed out. Showing Demonstration Data preview.',
    });
    router.refresh();
  }

  function openBookingForDoctor(doctorId: string) {
    setBookingDoctorId(doctorId);
    setBookingOpen(true);
  }

  async function handleBookAppointment(e: React.FormEvent) {
    e.preventDefault();
    const chosenDoctor = doctors.find((d) => d.id === bookingDoctorId) ?? doctors[0];
    if (!chosenDoctor) return;

    const scheduledIso = bookingDateTime
      ? new Date(bookingDateTime).toISOString()
      : new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    if (configured && profile && patient) {
      setBookingSubmitting(true);
      try {
        const client = createBrowserSupabaseClient();
        const res = await createAppointment(client, {
          patient_id: patient.id,
          doctor_id: chosenDoctor.id,
          scheduled_at: scheduledIso,
          reason: bookingReason.trim() || 'Patient portal consultation',
        });

        if (res.error || !res.data) {
          setStatusFeedback({
            variant: 'error',
            message: res.error ?? 'Could not schedule appointment.',
          });
          return;
        }

        const newCard: DemoAppointmentCard = {
          id: res.data.id,
          doctorName: chosenDoctor.name,
          specialty: chosenDoctor.specialty,
          clinic: chosenDoctor.clinic,
          scheduledAt: res.data.scheduled_at,
          durationMinutes: res.data.duration_minutes,
          status: res.data.status,
          reason: res.data.reason ?? 'Patient portal consultation',
          isDemo: true,
        };
        setAppointments((prev) => [newCard, ...prev]);
        setBookingOpen(false);
        setBookingReason('');
        setStatusFeedback({
          variant: 'success',
          message: `Appointment requested with ${chosenDoctor.name}.`,
        });
      } finally {
        setBookingSubmitting(false);
      }
      return;
    }

    // Demo mode local state addition (clearly labeled)
    const demoNew: DemoAppointmentCard = {
      id: `demo-appt-${Date.now()}`,
      doctorName: chosenDoctor.name,
      specialty: chosenDoctor.specialty,
      clinic: chosenDoctor.clinic,
      scheduledAt: scheduledIso,
      durationMinutes: 30,
      status: 'scheduled',
      reason: bookingReason.trim() || 'Consultation preview (Demo Mode)',
      isDemo: true,
    };
    setAppointments((prev) => [demoNew, ...prev]);
    setUsingDemoAppointments(true);
    setBookingOpen(false);
    setBookingReason('');
    setStatusFeedback({
      variant: 'info',
      message: `Added sample appointment with ${chosenDoctor.name} in Demonstration Mode (not persisted to backend).`,
    });
  }

  async function handleCancelAppointment(apptId: string) {
    if (configured && profile && patient && !usingDemoAppointments) {
      const client = createBrowserSupabaseClient();
      const res = await updateAppointmentStatus(client, apptId, 'cancelled');
      if (res.error) {
        setStatusFeedback({ variant: 'error', message: res.error });
        return;
      }
    }

    setAppointments((prev) =>
      prev.map((a) => (a.id === apptId ? { ...a, status: 'cancelled' } : a))
    );
    if (selectedAppointment?.id === apptId) {
      setSelectedAppointment((prev) =>
        prev ? { ...prev, status: 'cancelled' } : null
      );
    }
    setStatusFeedback({
      variant: 'warning',
      message: usingDemoAppointments
        ? 'Appointment marked cancelled in Demonstration Mode.'
        : 'Appointment cancelled.',
    });
  }

  function handleAiSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!aiQuestion.trim()) return;
    setAiAnswer(
      `Phase 1 Informational Preview for "${aiQuestion.trim()}": AI clinical triage is not active in Phase 1. Please prepare your symptom timeline and book a visit with one of our verified specialists.`
    );
  }

  const specialties = React.useMemo(() => {
    const unique = Array.from(new Set(doctors.map((d) => d.specialty)));
    return [
      { value: 'all', label: 'All Specialties' },
      ...unique.map((s) => ({ value: s, label: s })),
    ];
  }, [doctors]);

  const filteredDoctors = React.useMemo(() => {
    return doctors.filter((doc) => {
      const matchesSpecialty =
        specialtyFilter === 'all' || doc.specialty === specialtyFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        doc.specialty.toLowerCase().includes(q) ||
        doc.clinic.toLowerCase().includes(q);
      return matchesSpecialty && matchesQuery;
    });
  }, [doctors, specialtyFilter, searchQuery]);

  const upcomingCount = appointments.filter(
    (a) => a.status === 'scheduled' || a.status === 'confirmed'
  ).length;

  const isDemoMode = !configured || !profile || usingDemoAppointments;

  return (
    <div className="min-h-screen flex flex-col bg-[#F0F7FF] text-slate-900">
      <PortalNavbar
        portal="patient"
        brandHref="/"
        navLinks={[
          { label: 'Home', href: '/' },
          { label: 'Dashboard', href: '/dashboard', active: true },
          { label: 'Find Doctors', href: '/doctors' },
          { label: 'Emergency Info', href: '#emergency-card' },
        ]}
        user={
          profile
            ? {
                name: profile.full_name,
                email: profile.email,
                role: profile.role,
              }
            : null
        }
        onSignOut={profile ? handleSignOut : undefined}
        actions={
          !profile ? (
            <div className="flex items-center gap-2">
              <Link href="/login">
                <Button
                  variant="outline"
                  size="sm"
                  portal="patient"
                  leftIcon={<LogIn className="h-3.5 w-3.5" />}
                >
                  Sign In
                </Button>
              </Link>
              <Link href="/register">
                <Button
                  variant="primary"
                  size="sm"
                  portal="patient"
                  leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                >
                  Register
                </Button>
              </Link>
            </div>
          ) : (
            <Button
              variant="primary"
              size="sm"
              portal="patient"
              leftIcon={<CalendarPlus className="h-3.5 w-3.5" />}
              onClick={() => setBookingOpen(true)}
            >
              Book Visit
            </Button>
          )
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {/* Header Row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {profile ? `Welcome back, ${profile.full_name}` : 'Patient Dashboard'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your upcoming visits, discover verified doctors, and preview Phase 1
              care tools.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              portal="patient"
              leftIcon={<CalendarPlus className="h-4 w-4" />}
              onClick={() => setBookingOpen(true)}
            >
              New Appointment
            </Button>
            {profile && (
              <Button variant="outline" portal="patient" onClick={handleSignOut}>
                Sign Out
              </Button>
            )}
          </div>
        </div>

        {/* Auth / Demo Banner */}
        {!loading && (!configured || !profile) && (
          <DemoBanner
            portal="patient"
            title={
              !configured
                ? 'Demonstration Data Active (Supabase Unconfigured)'
                : 'Sign In to Access Your Personal Records'
            }
            description={
              !configured
                ? 'Supabase environment variables are not configured. You are viewing clearly labeled Demonstration Data. Authentication is never faked.'
                : 'You are not currently signed in. Sample Demonstration Data is shown below — sign in or register to view and save your real appointments.'
            }
            action={
              <div className="flex flex-wrap gap-2">
                <Link href="/login">
                  <Button variant="primary" size="sm" portal="patient">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="outline" size="sm" portal="patient">
                    Register
                  </Button>
                </Link>
              </div>
            }
          />
        )}

        {statusFeedback && (
          <Alert
            variant={statusFeedback.variant}
            onDismiss={() => setStatusFeedback(null)}
          >
            {statusFeedback.message}
          </Alert>
        )}

        {/* Stat Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            portal="patient"
            label="Upcoming Appointments"
            value={upcomingCount}
            subtitle={
              usingDemoAppointments
                ? 'Sample schedule preview'
                : 'Live patient schedule'
            }
            icon={<Calendar className="h-5 w-5" />}
            isDemo={usingDemoAppointments}
          />
          <StatCard
            portal="patient"
            label="Verified Doctors"
            value={doctors.length}
            subtitle="Approved & active clinicians"
            icon={<Stethoscope className="h-5 w-5" />}
          />
          <StatCard
            portal="patient"
            label="AI Health Assistant"
            value="Phase 1"
            subtitle="Informational preview only"
            icon={<Bot className="h-5 w-5" />}
          />
          <StatCard
            portal="patient"
            label="Emergency Guidance"
            value="911 Info"
            subtitle="Non-dispatch SOS reference"
            icon={<HeartPulse className="h-5 w-5" />}
          />
        </section>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Upcoming Appointments */}
          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <CardTitle>Upcoming &amp; Recent Appointments</CardTitle>
                  {usingDemoAppointments && (
                    <Badge variant="warning" size="sm">
                      Demonstration Data
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  View visit details, check status, or schedule a new consultation.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                portal="patient"
                onClick={() => setBookingOpen(true)}
              >
                + Schedule
              </Button>
            </CardHeader>
            <CardContent>
              {appointments.length === 0 ? (
                <EmptyState
                  portal="patient"
                  icon={<Calendar className="h-6 w-6" />}
                  title="No appointments scheduled"
                  description="Book a visit with one of our verified specialists to get started."
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      portal="patient"
                      onClick={() => setBookingOpen(true)}
                    >
                      Book Appointment
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {appointments.map((appt) => (
                    <div
                      key={appt.id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between hover:border-blue-200 transition-colors"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900">
                            {appt.doctorName}
                          </p>
                          <StatusBadge status={appt.status} size="sm" />
                          {usingDemoAppointments && (
                            <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                              Demo
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-[#0284C7]">
                          {appt.specialty} • {appt.clinic}
                        </p>
                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {formatDateTime(appt.scheduledAt)} ({appt.durationMinutes} min)
                        </p>
                        <p className="text-xs text-slate-500 truncate">{appt.reason}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          portal="patient"
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          onClick={() => setSelectedAppointment(appt)}
                        >
                          Details
                        </Button>
                        {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCancelAppointment(appt.id)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right Column: AI Assistant Preview + Emergency Card */}
          <div className="lg:col-span-5 space-y-6">
            {/* AI Healthcare Assistant Preview Card */}
            <Card className="border-blue-200">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                      <Bot className="h-4 w-4" />
                    </span>
                    <CardTitle className="text-base">AI Healthcare Assistant</CardTitle>
                  </div>
                  <Badge variant="warning" size="sm">
                    Phase 1 Placeholder
                  </Badge>
                </div>
                <CardDescription>
                  Ask general visit-prep questions. Not a diagnostic tool.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {AI_PREVIEW_SAMPLES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => setAiAnswer(sample.response)}
                      className="rounded-md border border-blue-200 bg-blue-50/60 px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100 transition-colors"
                    >
                      {sample.suggestedSpecialty} tip
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed">
                  {aiAnswer}
                </div>

                <form onSubmit={handleAiSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    placeholder="Ask a visit-prep question..."
                    aria-label="Ask a visit-prep question"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <Button type="submit" variant="primary" size="sm" portal="patient">
                    Ask
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Emergency Assistance Card */}
            <Card id="emergency-card" className="border-red-200 bg-red-50/50">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 text-white">
                      <ShieldAlert className="h-4 w-4" />
                    </span>
                    <CardTitle className="text-base text-red-950">
                      Emergency Assistance
                    </CardTitle>
                  </div>
                  <Badge variant="danger" size="sm">
                    Non-Dispatch SOS Info
                  </Badge>
                </div>
                <CardDescription className="text-red-900">
                  Immediate guidance for urgent medical situations.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-red-900 leading-relaxed">
                  MediConnect AI Phase 1 does not dispatch ambulances or emergency
                  responders. For chest pain, trouble breathing, or severe injury, call{' '}
                  <strong>911</strong> immediately.
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-red-200 bg-white p-2.5">
                    <p className="font-semibold text-red-950">Emergency Services</p>
                    <p className="text-red-700 font-bold">Dial 911</p>
                  </div>
                  <div className="rounded-lg border border-red-200 bg-white p-2.5">
                    <p className="font-semibold text-red-950">Crisis Lifeline</p>
                    <p className="text-red-700 font-bold">Dial 988</p>
                  </div>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  fullWidth
                  leftIcon={<PhoneCall className="h-4 w-4" />}
                  onClick={() => setEmergencyModalOpen(true)}
                >
                  Open Emergency Checklist &amp; Helplines
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Doctor Discovery Quick Cards */}
        <section id="doctor-discovery">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle>Doctor Discovery</CardTitle>
                    <Badge variant="success" size="sm" dot>
                      Verified Only
                    </Badge>
                    <Link
                      href="/doctors"
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Open Full Directory &amp; Map &rarr;
                    </Link>
                  </div>
                  <CardDescription>
                    Browse approved, active specialists verified by MediConnect AI.
                  </CardDescription>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    placeholder="Search doctor or clinic..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    leftIcon={<Search className="h-4 w-4" />}
                    portal="patient"
                    containerClassName="w-full sm:w-56"
                  />
                  <Select
                    value={specialtyFilter}
                    onChange={(e) => setSpecialtyFilter(e.target.value)}
                    options={specialties}
                    portal="patient"
                    containerClassName="w-full sm:w-44"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Loading verified doctors...
                </div>
              ) : doctors.length === 0 ? (
                <EmptyState
                  portal="patient"
                  icon={<Stethoscope className="h-6 w-6" />}
                  title="No verified doctors currently available"
                  description={
                    configured
                      ? 'Only admin-verified, active doctors appear here. Please check back soon as new specialists complete credential verification.'
                      : 'Supabase is not configured in this environment. Connect Supabase to load live verified doctors.'
                  }
                />
              ) : filteredDoctors.length === 0 ? (
                <EmptyState
                  portal="patient"
                  icon={<Stethoscope className="h-6 w-6" />}
                  title="No matching doctors found"
                  description="Try clearing your search filter or choosing another specialty."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      portal="patient"
                      onClick={() => {
                        setSearchQuery('');
                        setSpecialtyFilter('all');
                      }}
                    >
                      Reset Filters
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredDoctors.map((doc) => {
                    const qualificationParts = [
                      doc.medicalDegree,
                      doc.university,
                      doc.graduationYear ? String(doc.graduationYear) : null,
                    ].filter(Boolean);

                    return (
                      <div
                        key={doc.id}
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 hover:border-blue-300 transition-colors"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              {doc.avatarUrl ? (
                                <img
                                  src={doc.avatarUrl}
                                  alt={doc.name}
                                  className="h-11 w-11 shrink-0 rounded-full object-cover border border-blue-100"
                                />
                              ) : (
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-[#2563EB] border border-blue-100">
                                  {getInitials(doc.name)}
                                </span>
                              )}
                              <div className="min-w-0">
                                <h3 className="text-sm font-semibold text-slate-900 truncate">
                                  {doc.name}
                                </h3>
                                <p className="text-xs font-medium text-[#0284C7]">
                                  {doc.specialty} • {doc.experienceYears} yrs exp.
                                </p>
                              </div>
                            </div>
                            <Badge variant="success" size="sm" dot>
                              Verified
                            </Badge>
                          </div>

                          {qualificationParts.length > 0 && (
                            <p className="text-xs text-slate-700 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                              <span className="font-semibold">Qualifications:</span>{' '}
                              {qualificationParts.join(' • ')}
                            </p>
                          )}

                          <p className="text-xs text-slate-600 line-clamp-2">{doc.bio}</p>

                          <div className="space-y-1 text-xs text-slate-600 pt-1 border-t border-slate-100">
                            <p className="font-medium text-slate-800">{doc.clinic}</p>
                            {doc.clinicAddress && (
                              <p className="text-[11px] text-slate-500">
                                {doc.clinicAddress}
                              </p>
                            )}
                            <p className="text-xs font-semibold text-[#2563EB] pt-0.5">
                              Consultation Fee: ${doc.consultationFee}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="secondary"
                          size="sm"
                          fullWidth
                          portal="patient"
                          className="mt-4"
                          onClick={() => openBookingForDoctor(doc.id)}
                        >
                          Book Visit
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Book Appointment Modal */}
      {bookingOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-slate-100">
              <div>
                <CardTitle id="booking-modal-title">Book Appointment</CardTitle>
                <CardDescription>
                  {isDemoMode
                    ? 'Demonstration mode — saves to local preview list.'
                    : 'Schedule a consultation with a verified doctor.'}
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setBookingOpen(false)}
                aria-label="Close booking modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <form onSubmit={handleBookAppointment}>
              <CardContent className="space-y-4 pt-4">
                {doctors.length === 0 ? (
                  <Alert variant="warning" title="No Verified Doctors Available">
                    Appointments can be booked once at least one verified doctor is
                    available and accepting patients.
                  </Alert>
                ) : (
                  <>
                    <Select
                      label="Select Doctor"
                      value={bookingDoctorId}
                      onChange={(e) => setBookingDoctorId(e.target.value)}
                      options={doctors.map((d) => ({
                        value: d.id,
                        label: `${d.name} (${d.specialty})`,
                      }))}
                      portal="patient"
                      required
                    />

                    <Input
                      label="Preferred Date & Time"
                      type="datetime-local"
                      value={bookingDateTime}
                      onChange={(e) => setBookingDateTime(e.target.value)}
                      portal="patient"
                      required
                    />

                    <Textarea
                      label="Reason for Visit"
                      placeholder="Briefly describe your symptoms or check-up goals..."
                      value={bookingReason}
                      onChange={(e) => setBookingReason(e.target.value)}
                      portal="patient"
                      rows={3}
                    />
                  </>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setBookingOpen(false)}
                  >
                    Cancel
                  </Button>
                  {doctors.length > 0 && (
                    <Button
                      type="submit"
                      variant="primary"
                      portal="patient"
                      loading={bookingSubmitting}
                    >
                      Confirm Booking
                    </Button>
                  )}
                </div>
              </CardContent>
            </form>
          </Card>
        </div>
      )}

      {/* Appointment Details Modal */}
      {selectedAppointment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="appt-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-slate-100">
              <div>
                <CardTitle id="appt-detail-title">Appointment Details</CardTitle>
                <CardDescription>{selectedAppointment.clinic}</CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAppointment(null)}
                aria-label="Close appointment details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">
                  {selectedAppointment.doctorName}
                </span>
                <StatusBadge status={selectedAppointment.status} />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs text-slate-700">
                <p>
                  <strong>Specialty:</strong> {selectedAppointment.specialty}
                </p>
                <p>
                  <strong>Scheduled:</strong>{' '}
                  {formatDateTime(selectedAppointment.scheduledAt)} (
                  {selectedAppointment.durationMinutes} mins)
                </p>
                <p>
                  <strong>Reason:</strong> {selectedAppointment.reason}
                </p>
              </div>

              <Alert variant="info" title="Phase 1 Telehealth Note">
                Video consultation links will be activated in Phase 2 when live
                telehealth rooms are enabled.
              </Alert>

              <div className="flex justify-end gap-2">
                {selectedAppointment.status !== 'cancelled' &&
                  selectedAppointment.status !== 'completed' && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleCancelAppointment(selectedAppointment.id)}
                    >
                      Cancel Visit
                    </Button>
                  )}
                <Button
                  variant="primary"
                  size="sm"
                  portal="patient"
                  onClick={() => setSelectedAppointment(null)}
                >
                  Close
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Emergency Checklist Modal */}
      {emergencyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="emergency-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-md border-red-200 shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-red-100 bg-red-50/70 rounded-t-xl">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-600" />
                <div>
                  <CardTitle id="emergency-modal-title" className="text-red-950">
                    Emergency Assistance Info
                  </CardTitle>
                  <CardDescription className="text-red-800">
                    Non-dispatch SOS reference card
                  </CardDescription>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEmergencyModalOpen(false)}
                aria-label="Close emergency info"
                className="rounded-lg p-1.5 text-red-500 hover:bg-red-100"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <Alert variant="error" title="Important Disclaimer">
                This portal does NOT dispatch emergency responders. Always dial your
                local emergency number directly in an emergency.
              </Alert>

              <ul className="space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-2.5">
                  <PhoneCall className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      911 — Medical, Fire &amp; Police Emergency
                    </p>
                    <p className="text-xs text-slate-600">
                      Chest pain, shortness of breath, stroke symptoms, severe bleeding.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-2.5">
                  <Info className="h-4 w-4 shrink-0 text-[#0284C7] mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      1-800-222-1222 — Poison Control
                    </p>
                    <p className="text-xs text-slate-600">
                      24/7 confidential guidance for accidental exposures.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-2.5">
                  <HeartPulse className="h-4 w-4 shrink-0 text-[#2563EB] mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      988 — Suicide &amp; Crisis Lifeline
                    </p>
                    <p className="text-xs text-slate-600">
                      Free, confidential 24/7 mental health support.
                    </p>
                  </div>
                </li>
              </ul>

              <div className="flex justify-end">
                <Button
                  variant="primary"
                  portal="patient"
                  onClick={() => setEmergencyModalOpen(false)}
                >
                  Got It
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
