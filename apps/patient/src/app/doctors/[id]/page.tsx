'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  ShieldCheck,
  Star,
  Stethoscope,
} from 'lucide-react';
import type { Doctor } from '@mediconnect/shared-types';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PortalNavbar,
} from '@mediconnect/shared-ui';
import {
  buildGoogleMapsDirectionsUrl,
  formatDateTime,
  isSupabaseConfigured,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getVerifiedDoctorById,
} from '@mediconnect/supabase';
import { DoctorMapView } from '@/components/DoctorMapView';

interface ClinicPlaceDetails {
  placeId: string;
  name: string | null;
  formattedAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  userRatingsTotal: number | null;
  googleMapsUrl: string | null;
  attribution: string;
}

function maskLicenseNumber(license: string): string {
  const trimmed = license.trim();
  if (trimmed.length <= 4) return 'Verified';
  return `••••${trimmed.slice(-4)}`;
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^dr\.\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? 'DR').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export default function DoctorProfilePage() {
  const params = useParams<{ id: string }>();
  const doctorId = params?.id ?? '';
  const configured = isSupabaseConfigured();

  const [doctor, setDoctor] = React.useState<Doctor | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [livePlace, setLivePlace] = React.useState<ClinicPlaceDetails | null>(null);

  React.useEffect(() => {
    let active = true;

    async function loadDoctor() {
      if (!configured || !doctorId) {
        if (active) setLoading(false);
        return;
      }

      try {
        const client = createBrowserSupabaseClient();
        const res = await getVerifiedDoctorById(client, doctorId);

        if (!active) return;

        if (res.error) {
          setError(res.error);
          setDoctor(null);
        } else if (
          res.data &&
          res.data.verification_status === 'approved' &&
          res.data.is_accepting_patients
        ) {
          setDoctor(res.data);

          // Optionally enrich clinic Google Places info if configured on server
          if (res.data.google_place_id || res.data.clinic_name) {
            const qs = new URLSearchParams();
            if (res.data.google_place_id) {
              qs.set('placeId', res.data.google_place_id);
            } else if (res.data.clinic_name) {
              qs.set(
                'query',
                [res.data.clinic_name, res.data.clinic_address, res.data.city]
                  .filter(Boolean)
                  .join(' ')
              );
            }
            fetch(`/api/places/clinic?${qs.toString()}`)
              .then((r) => r.json())
              .then((json: { configured?: boolean; place?: ClinicPlaceDetails | null }) => {
                if (active && json.configured && json.place) {
                  setLivePlace(json.place);
                }
              })
              .catch(() => {
                // Non-blocking enrichment
              });
          }
        } else {
          setDoctor(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDoctor();
    return () => {
      active = false;
    };
  }, [configured, doctorId]);

  const displayName = doctor?.profile?.full_name
    ? doctor.profile.full_name.toLowerCase().startsWith('dr.')
      ? doctor.profile.full_name
      : `Dr. ${doctor.profile.full_name}`
    : 'Verified Specialist';

  const clinicRating = livePlace?.rating ?? doctor?.clinic_google_rating ?? null;
  const clinicReviewCount =
    livePlace?.userRatingsTotal ?? doctor?.clinic_google_review_count ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F0F7FF] text-slate-900">
      <PortalNavbar
        portal="patient"
        brandHref="/"
        navLinks={[
          { label: 'Home', href: '/' },
          { label: 'Doctors', href: '/doctors', active: true },
          { label: 'Dashboard', href: '/dashboard' },
        ]}
        actions={
          <Link href="/doctors">
            <Button
              variant="outline"
              size="sm"
              portal="patient"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            >
              All Doctors
            </Button>
          </Link>
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {loading ? (
          <Card>
            <CardContent className="py-16 text-center text-sm text-slate-500">
              Loading verified doctor profile...
            </CardContent>
          </Card>
        ) : error ? (
          <Alert variant="error" title="Unable to load profile">
            {error}
          </Alert>
        ) : !doctor ? (
          <Card>
            <CardContent className="py-12">
              <EmptyState
                portal="patient"
                icon={<Stethoscope className="h-6 w-6" />}
                title="Verified doctor profile unavailable"
                description={
                  configured
                    ? 'This doctor profile is either not found or not currently approved and accepting patients.'
                    : 'Supabase is not configured in this environment. Connect Supabase to view live verified doctor profiles.'
                }
                action={
                  <Link href="/doctors">
                    <Button variant="primary" size="sm" portal="patient">
                      Back to Doctor Directory
                    </Button>
                  </Link>
                }
              />
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Profile Hero Card */}
            <Card className="border-blue-200">
              <CardContent className="pt-6">
                <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-start gap-4">
                    {doctor.profile?.avatar_url ? (
                      <img
                        src={doctor.profile.avatar_url}
                        alt={displayName}
                        className="h-20 w-20 shrink-0 rounded-2xl object-cover border border-blue-200"
                      />
                    ) : (
                      <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-xl font-bold text-[#2563EB] border border-blue-200">
                        {getInitials(displayName)}
                      </span>
                    )}

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-bold text-slate-900">
                          {displayName}
                        </h1>
                        <Badge variant="success" size="sm" dot>
                          Verified Specialist
                        </Badge>
                      </div>
                      <p className="text-sm font-semibold text-[#0284C7]">
                        {doctor.specialty} • {doctor.years_experience} years experience
                      </p>
                      {(doctor.medical_degree || doctor.university) && (
                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                          <Award className="h-3.5 w-3.5 text-[#2563EB]" />
                          {[
                            doctor.medical_degree,
                            doctor.university,
                            doctor.graduation_year ? String(doctor.graduation_year) : null,
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                    <div className="text-left md:text-right">
                      <p className="text-xs text-slate-500">Consultation Fee</p>
                      <p className="text-2xl font-bold text-[#2563EB]">
                        ${doctor.consultation_fee ?? 100}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/dashboard?bookDoctor=${doctor.id}`}>
                        <Button
                          variant="primary"
                          size="lg"
                          portal="patient"
                          leftIcon={<Calendar className="h-4 w-4" />}
                        >
                          Book Appointment
                        </Button>
                      </Link>
                      <a
                        href={buildGoogleMapsDirectionsUrl({
                          clinicName: livePlace?.name ?? doctor.clinic_name,
                          address:
                            livePlace?.formattedAddress ??
                            doctor.clinic_address ??
                            doctor.city,
                          latitude: livePlace?.latitude ?? doctor.latitude,
                          longitude: livePlace?.longitude ?? doctor.longitude,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button
                          variant="outline"
                          size="lg"
                          portal="patient"
                          leftIcon={<Navigation className="h-4 w-4" />}
                        >
                          Get Directions
                        </Button>
                      </a>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Details Grid */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">About &amp; Clinical Bio</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm text-slate-700 leading-relaxed">
                    <p>
                      {doctor.bio ||
                        `${displayName} is a verified ${doctor.specialty} specialist accepting patients through MediConnect AI.`}
                    </p>

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1.5">
                      <div className="flex items-center gap-2 text-emerald-900 font-semibold text-xs">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        <span>Credential &amp; Registration Verification</span>
                      </div>
                      <p className="text-xs text-emerald-800">
                        Medical Council:{' '}
                        <strong>
                          {doctor.council_name || 'Verified Medical Registry'}
                        </strong>{' '}
                        • Registration ID:{' '}
                        <strong>{maskLicenseNumber(doctor.license_number)}</strong>
                      </p>
                      {doctor.official_registry_verified && (
                        <p className="text-[11px] text-emerald-700">
                          Human-verified against official medical registration records.
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Availability &amp; Appointment Preview
                    </CardTitle>
                    <CardDescription>
                      Book directly in your Patient Dashboard.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-2 text-sm text-slate-800">
                      <Clock className="h-4 w-4 text-[#0284C7]" />
                      <span>
                        {doctor.availability_summary ||
                          'Accepting new patient consultations'}
                      </span>
                    </div>
                    {doctor.next_available_slot && (
                      <p className="text-xs text-slate-600">
                        Next listed slot:{' '}
                        <strong>{formatDateTime(doctor.next_available_slot)}</strong>
                      </p>
                    )}
                    <Link href={`/dashboard?bookDoctor=${doctor.id}`} className="inline-block">
                      <Button variant="secondary" size="sm" portal="patient">
                        Proceed to Booking
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              </div>

              <div className="lg:col-span-5 space-y-6">
                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-[#2563EB]" />
                      <CardTitle className="text-base">Clinic Information</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="font-semibold text-slate-900">
                      {livePlace?.name ?? doctor.clinic_name ?? 'Verified Partner Clinic'}
                    </p>
                    <p className="text-xs text-slate-600 flex items-start gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#0284C7]" />
                      <span>
                        {livePlace?.formattedAddress ??
                          ([doctor.clinic_address, doctor.locality, doctor.city]
                            .filter(Boolean)
                            .join(', ') ||
                            'Clinic address provided upon booking')}
                      </span>
                    </p>

                    {typeof clinicRating === 'number' && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
                          <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                          <span>{clinicRating.toFixed(1)}</span>
                          {typeof clinicReviewCount === 'number' && (
                            <span className="text-xs font-normal text-amber-800">
                              ({clinicReviewCount} Google reviews)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-amber-800">
                          {livePlace?.attribution ??
                            'Clinic Google rating (clinic location only)'}
                        </p>
                      </div>
                    )}

                    <a
                      href={
                        livePlace?.googleMapsUrl ??
                        buildGoogleMapsDirectionsUrl({
                          clinicName: doctor.clinic_name,
                          address: doctor.clinic_address || doctor.city,
                          latitude: doctor.latitude,
                          longitude: doctor.longitude,
                        })
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      <span>Open Clinic in Google Maps</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Map View */}
            <DoctorMapView doctors={[doctor]} selectedDoctorId={doctor.id} />
          </>
        )}
      </main>
    </div>
  );
}
