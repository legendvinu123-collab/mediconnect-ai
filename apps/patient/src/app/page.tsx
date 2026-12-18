'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  HeartPulse,
  PhoneCall,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import {
  Alert,
  Badge,
  BrandLogo,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PortalNavbar,
} from '@mediconnect/shared-ui';
import { AI_PREVIEW_SAMPLES, DEMO_DOCTORS } from '@/lib/demo-data';

export default function PatientLandingPage() {
  const [selectedPromptId, setSelectedPromptId] = React.useState<string>(
    AI_PREVIEW_SAMPLES[0]?.id ?? 'headache'
  );
  const [customQuestion, setCustomQuestion] = React.useState('');
  const [customSubmitted, setCustomSubmitted] = React.useState<string | null>(null);

  const activeSample =
    AI_PREVIEW_SAMPLES.find((item) => item.id === selectedPromptId) ??
    AI_PREVIEW_SAMPLES[0];

  function handleCustomPreviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customQuestion.trim()) return;
    setCustomSubmitted(customQuestion.trim());
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F0F7FF] text-slate-900">
      <PortalNavbar
        portal="patient"
        brandHref="/"
        navLinks={[
          { label: 'Features', href: '#features' },
          { label: 'Find Doctors', href: '/doctors' },
          { label: 'Appointments', href: '#appointments' },
          { label: 'Emergency Info', href: '#emergency' },
          { label: 'Dashboard', href: '/dashboard' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm" portal="patient">
                Sign In
              </Button>
            </Link>
            <Link href="/register">
              <Button variant="primary" size="sm" portal="patient">
                Register
              </Button>
            </Link>
          </div>
        }
      />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-blue-100 bg-gradient-to-b from-white via-[#EFF6FF] to-[#F0F7FF]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>MediConnect AI • Patient Portal (Phase 1)</span>
                </div>

                <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl leading-tight">
                  Connected, compassionate healthcare —{' '}
                  <span className="text-[#2563EB]">built around you.</span>
                </h1>

                <p className="max-w-2xl text-base text-slate-600 sm:text-lg leading-relaxed">
                  Discover verified specialists, schedule appointments seamlessly, and
                  explore our Phase 1 AI Healthcare Assistant preview — all inside a
                  secure, patient-first portal.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link href="/register">
                    <Button
                      variant="primary"
                      size="lg"
                      portal="patient"
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      Register as Patient
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button variant="outline" size="lg" portal="patient">
                      Patient Login
                    </Button>
                  </Link>
                  <Link href="/dashboard">
                    <Button variant="secondary" size="lg" portal="patient">
                      Explore Dashboard
                    </Button>
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-3 pt-3 sm:grid-cols-3">
                  <div className="flex items-center gap-2.5 text-sm text-slate-700">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#0284C7]" />
                    <span>Verified Doctor Network</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-sm text-slate-700">
                    <Calendar className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <span>Fast Appointment Booking</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-sm text-slate-700">
                    <Bot className="h-4 w-4 shrink-0 text-[#0284C7]" />
                    <span>AI Assistant (Phase 1 Preview)</span>
                  </div>
                </div>
              </div>

              {/* Hero Preview Card */}
              <div className="lg:col-span-5">
                <Card className="border-blue-200/80 shadow-md">
                  <CardHeader className="border-b border-slate-100 bg-blue-50/50 rounded-t-xl">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white">
                          <HeartPulse className="h-5 w-5" />
                        </span>
                        <div>
                          <CardTitle className="text-base">Patient Care Snapshot</CardTitle>
                          <CardDescription>Interactive portal preview</CardDescription>
                        </div>
                      </div>
                      <Badge variant="info" size="sm">
                        Phase 1
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-5">
                    <div className="rounded-xl border border-blue-100 bg-[#EFF6FF] p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                          Next Sample Visit
                        </span>
                        <Badge variant="success" size="sm" dot>
                          Confirmed
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-slate-900">
                        Dr. Elena Rostova, MD • Cardiology
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-blue-600" />
                        Tomorrow at 10:00 AM • Virtual / Clinic
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-slate-200 bg-white p-3">
                        <p className="text-xs text-slate-500">Verified Specialists</p>
                        <p className="mt-1 text-xl font-bold text-slate-900">4+ Demo</p>
                        <p className="text-[11px] text-[#0284C7] font-medium">
                          Ready to browse
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-white p-3">
                        <p className="text-xs text-slate-500">AI Triage Helper</p>
                        <p className="mt-1 text-xl font-bold text-slate-900">Preview</p>
                        <p className="text-[11px] text-amber-700 font-medium">
                          Non-diagnostic
                        </p>
                      </div>
                    </div>

                    <Link href="/dashboard" className="block">
                      <Button variant="primary" fullWidth portal="patient">
                        Open Patient Dashboard
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Emergency Quick-Info Banner */}
        <section id="emergency" className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-red-200 bg-red-50/90 p-4 sm:p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white">
                  <PhoneCall className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-bold text-red-950">
                      Emergency Assistance Quick Info
                    </h2>
                    <Badge variant="danger" size="sm">
                      Non-Dispatch Informational Banner
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-red-900 leading-relaxed">
                    If you are experiencing a life-threatening medical emergency (chest
                    pain, difficulty breathing, severe bleeding), call{' '}
                    <strong>911</strong> (or your local emergency number) immediately.
                    MediConnect AI Phase 1 does not dispatch emergency services.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Link href="/dashboard#emergency-card">
                  <Button variant="danger" size="sm">
                    View Emergency Contacts
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Previews: AI Assistant & Appointment Booking */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 max-w-2xl">
            <Badge variant="info" portal="patient" className="mb-2">
              Platform Capabilities
            </Badge>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Designed for clarity at every step of care
            </h2>
            <p className="mt-2 text-slate-600">
              Explore our Phase 1 patient features below. All AI previews are strictly
              informational and do not replace professional medical advice.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* AI Healthcare Assistant Phase 1 Preview */}
            <Card className="lg:col-span-7 border-blue-200">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                      <Bot className="h-5 w-5" />
                    </span>
                    <div>
                      <CardTitle>AI Healthcare Assistant</CardTitle>
                      <CardDescription>
                        Visit preparation &amp; general wellness guidance
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="warning" size="sm">
                    Phase 1 Preview • No Real AI Diagnosis
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert variant="info" title="Informational Preview Only">
                  This Phase 1 preview demonstrates how patients will prepare questions
                  for their doctor. It does not provide medical diagnosis or clinical
                  triage.
                </Alert>

                <div className="flex flex-wrap gap-2">
                  {AI_PREVIEW_SAMPLES.map((sample) => {
                    const isSelected = sample.id === selectedPromptId && !customSubmitted;
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => {
                          setSelectedPromptId(sample.id);
                          setCustomSubmitted(null);
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                          isSelected
                            ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {sample.suggestedSpecialty} question
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Sample Patient Prompt
                  </p>
                  <p className="text-sm font-medium text-slate-900">
                    &ldquo;{customSubmitted ?? activeSample?.prompt}&rdquo;
                  </p>
                  <div className="border-t border-slate-200 pt-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#0284C7]">
                      Assistant Preview Response
                    </p>
                    <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                      {customSubmitted
                        ? 'Phase 1 Informational Preview: Live LLM clinical reasoning is scheduled for Phase 2. Please consult a verified specialist in your Patient Dashboard for personalized medical advice.'
                        : activeSample?.response}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleCustomPreviewSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={customQuestion}
                    onChange={(e) => setCustomQuestion(e.target.value)}
                    placeholder="Try typing a visit-prep question..."
                    aria-label="Try typing a visit-prep question"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <Button type="submit" variant="primary" size="md" portal="patient">
                    Preview
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Appointment Booking Preview */}
            <Card id="appointments" className="lg:col-span-5 border-blue-200">
              <CardHeader>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-[#0284C7]">
                    <Calendar className="h-5 w-5" />
                  </span>
                  <div>
                    <CardTitle>Appointment Booking</CardTitle>
                    <CardDescription>Simple 3-step scheduling workflow</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ol className="space-y-3">
                  <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-xs font-bold text-white">
                      1
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Choose a Verified Doctor
                      </p>
                      <p className="text-xs text-slate-600">
                        Filter by specialty, clinic, and availability.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0284C7] text-xs font-bold text-white">
                      2
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Select Date, Time &amp; Reason
                      </p>
                      <p className="text-xs text-slate-600">
                        Add brief visit notes so your doctor is prepared.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                      3
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Track Status in Dashboard
                      </p>
                      <p className="text-xs text-slate-600">
                        View scheduled, confirmed, or completed visits anytime.
                      </p>
                    </div>
                  </li>
                </ol>

                <div className="pt-2 flex flex-col gap-2">
                  <Link href="/dashboard">
                    <Button variant="primary" fullWidth portal="patient">
                      Book or Preview Appointments
                    </Button>
                  </Link>
                  <Link href="/register">
                    <Button variant="outline" fullWidth portal="patient">
                      Create Free Patient Account
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Doctor Discovery Preview */}
        <section
          id="doctors"
          className="border-t border-blue-100 bg-white/80 py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-8">
              <div>
                <Badge variant="primary" portal="patient" className="mb-2">
                  Doctor Discovery Preview
                </Badge>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Connect with verified medical specialists
                </h2>
                <p className="mt-1.5 text-slate-600">
                  Sample specialist directory shown below. Live verified doctors sync
                  when Supabase is connected.
                </p>
              </div>
              <Link href="/doctors">
                <Button
                  variant="outline"
                  portal="patient"
                  leftIcon={<Search className="h-4 w-4" />}
                >
                  Browse Full Directory
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {DEMO_DOCTORS.map((doctor) => (
                <Card key={doctor.id} hoverable className="flex flex-col justify-between">
                  <CardContent className="pt-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                        <Stethoscope className="h-5 w-5" />
                      </span>
                      <Badge variant="info" size="sm">
                        Demo Profile
                      </Badge>
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {doctor.name}
                      </h3>
                      <p className="text-xs font-medium text-[#0284C7]">
                        {doctor.specialty} • {doctor.experienceYears} yrs exp.
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{doctor.bio}</p>
                    <div className="pt-1 text-xs text-slate-500 space-y-1">
                      <p className="flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                        {doctor.clinic}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Activity className="h-3.5 w-3.5 text-blue-600" />
                        Next: {doctor.nextAvailable}
                      </p>
                    </div>
                  </CardContent>
                  <div className="px-5 pb-5">
                    <Link href="/dashboard">
                      <Button variant="secondary" size="sm" fullWidth portal="patient">
                        Book in Dashboard
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-blue-100 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <BrandLogo portal="patient" size="sm" />
              <p className="text-xs text-slate-500">
                MediConnect AI Phase 1 — Patient Portal. Informational previews only;
                always consult a licensed clinician for medical decisions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
              <Link href="/login" className="hover:text-[#2563EB] transition-colors">
                Login
              </Link>
              <Link href="/register" className="hover:text-[#2563EB] transition-colors">
                Register
              </Link>
              <Link href="/dashboard" className="hover:text-[#2563EB] transition-colors">
                Dashboard
              </Link>
              <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Port 3100
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
