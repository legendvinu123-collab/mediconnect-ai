'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  ExternalLink,
  Filter,
  List,
  Map as MapIcon,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  Stethoscope,
} from 'lucide-react';
import type { Doctor, DoctorSortOption } from '@mediconnect/shared-types';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  PortalNavbar,
  Select,
} from '@mediconnect/shared-ui';
import {
  buildOsmDirectionsUrl,
  calculateDistanceKm,
  formatDateTime,
  formatDistanceKm,
  isSupabaseConfigured,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  searchVerifiedDoctors,
} from '@mediconnect/supabase';
import { DoctorMapView } from '@/components/DoctorMapView';

const PAGE_SIZE = 9;

function getDoctorDisplayName(doc: Doctor): string {
  const raw = doc.profile?.full_name?.trim() || 'Verified Specialist';
  return raw.toLowerCase().startsWith('dr.') ? raw : `Dr. ${raw}`;
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^dr\.\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? 'DR').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export default function DoctorsDirectoryPage() {
  const configured = isSupabaseConfigured();

  const [doctors, setDoctors] = React.useState<Doctor[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Search & filters
  const [searchQuery, setSearchQuery] = React.useState('');
  const [showSuggestions, setShowSuggestions] = React.useState(false);
  const [specialty, setSpecialty] = React.useState('');
  const [city, setCity] = React.useState('');
  const [locality, setLocality] = React.useState('');
  const [maxFee, setMaxFee] = React.useState('');
  const [minExperience, setMinExperience] = React.useState('');
  const [minRating, setMinRating] = React.useState('');
  const [availableOnly, setAvailableOnly] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<DoctorSortOption>('relevance');
  const [page, setPage] = React.useState(1);

  // View & geolocation
  const [viewMode, setViewMode] = React.useState<'list' | 'map'>('list');
  const [selectedMapDoctorId, setSelectedMapDoctorId] = React.useState<string | null>(null);
  const [userLocation, setUserLocation] = React.useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locating, setLocating] = React.useState(false);
  const [locationNotice, setLocationNotice] = React.useState<string | null>(null);
  const [locationSearch, setLocationSearch] = React.useState('');
  const [geocoding, setGeocoding] = React.useState(false);
  const [geocodeResults, setGeocodeResults] = React.useState<
    Array<{ id: string; label: string; latitude: number; longitude: number }>
  >([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);

  const fetchDoctors = React.useCallback(async () => {
    if (!configured) {
      setDoctors([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const client = createBrowserSupabaseClient();
      const res = await searchVerifiedDoctors(client, {
        query: searchQuery || undefined,
        specialty: specialty || undefined,
        city: city || undefined,
        locality: locality || undefined,
        maxFee: maxFee ? Number(maxFee) : undefined,
        minExperience: minExperience ? Number(minExperience) : undefined,
        minRating: minRating ? Number(minRating) : undefined,
        availableOnly,
        sortBy,
        userLatitude: userLocation?.latitude,
        userLongitude: userLocation?.longitude,
        page,
        pageSize: PAGE_SIZE,
      });

      if (res.error || !res.data) {
        setError(res.error ?? 'Failed to load verified doctors.');
        setDoctors([]);
        setTotal(0);
        return;
      }

      const approvedActive = res.data.items.filter(
        (d) => d.verification_status === 'approved' && d.is_accepting_patients
      );
      setDoctors(approvedActive);
      setTotal(res.data.total);
    } finally {
      setLoading(false);
    }
  }, [
    configured,
    searchQuery,
    specialty,
    city,
    locality,
    maxFee,
    minExperience,
    minRating,
    availableOnly,
    sortBy,
    userLocation,
    page,
  ]);

  React.useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  // Supabase Realtime subscription on public.doctors
  React.useEffect(() => {
    if (!configured) return;
    const client = createBrowserSupabaseClient();
    if (!client) return;

    const channel = client
      .channel('public-doctors-discovery')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'doctors' },
        () => {
          fetchDoctors();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [configured, fetchDoctors]);

  function handleUseMyLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationNotice('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    setLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setSortBy('distance_asc');
        setPage(1);
        setLocating(false);
        setLocationNotice('Location detected. Sorting verified clinics by distance.');
      },
      () => {
        setLocating(false);
        setLocationNotice('Unable to access your location. You can still filter by city or locality.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  async function handleGeocodeSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = locationSearch.trim();
    if (!q) return;

    setGeocoding(true);
    setLocationNotice(null);
    setGeocodeResults([]);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const json = (await res.json()) as {
        configured?: boolean;
        results?: Array<{
          id: string;
          label: string;
          latitude: number;
          longitude: number;
        }>;
        error?: string;
      };

      if (!json.configured) {
        setLocationNotice(
          'Geoapify geocoding is not configured on the server. Use "Use My Location" or filter by City/Locality.'
        );
        return;
      }

      if (json.error) {
        setLocationNotice(json.error);
        return;
      }

      const items = json.results ?? [];
      if (items.length === 0) {
        setLocationNotice(`No locations found for "${q}". Try a city or postal code.`);
        return;
      }

      setGeocodeResults(items);
      if (items[0]) {
        setUserLocation({
          latitude: items[0].latitude,
          longitude: items[0].longitude,
        });
        setSortBy('distance_asc');
        setPage(1);
        setLocationNotice(`Map centered near ${items[0].label}.`);
      }
    } catch {
      setLocationNotice('Location search is temporarily unavailable.');
    } finally {
      setGeocoding(false);
    }
  }

  function resetFilters() {
    setSearchQuery('');
    setSpecialty('');
    setCity('');
    setLocality('');
    setMaxFee('');
    setMinExperience('');
    setMinRating('');
    setAvailableOnly(false);
    setSortBy('relevance');
    setPage(1);
  }

  const suggestions = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || doctors.length === 0) return [];
    const seen = new Set<string>();
    const items: Array<{ label: string; value: string; kind: string }> = [];

    for (const doc of doctors) {
      const name = getDoctorDisplayName(doc);
      if (name.toLowerCase().includes(q) && !seen.has(name)) {
        seen.add(name);
        items.push({ label: name, value: name, kind: 'Doctor' });
      }
      if (doc.specialty.toLowerCase().includes(q) && !seen.has(doc.specialty)) {
        seen.add(doc.specialty);
        items.push({ label: doc.specialty, value: doc.specialty, kind: 'Specialty' });
      }
      if (doc.clinic_name && doc.clinic_name.toLowerCase().includes(q) && !seen.has(doc.clinic_name)) {
        seen.add(doc.clinic_name);
        items.push({ label: doc.clinic_name, value: doc.clinic_name, kind: 'Clinic' });
      }
      if (doc.city && doc.city.toLowerCase().includes(q) && !seen.has(doc.city)) {
        seen.add(doc.city);
        items.push({ label: doc.city, value: doc.city, kind: 'City' });
      }
      if (items.length >= 6) break;
    }

    return items;
  }, [searchQuery, doctors]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {/* Header & Search */}
        <div className="rounded-2xl border border-blue-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Find Verified Doctors
                </h1>
                <Badge variant="success" size="sm" dot>
                  Live Verified Directory
                </Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Browse admin-verified specialists accepting patients, compare clinic
                locations, and book your visit.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant={viewMode === 'list' ? 'primary' : 'outline'}
                size="sm"
                portal="patient"
                leftIcon={<List className="h-4 w-4" />}
                onClick={() => setViewMode('list')}
              >
                List
              </Button>
              <Button
                variant={viewMode === 'map' ? 'primary' : 'outline'}
                size="sm"
                portal="patient"
                leftIcon={<MapIcon className="h-4 w-4" />}
                onClick={() => setViewMode('map')}
              >
                Map
              </Button>
              <Button
                variant="outline"
                size="sm"
                portal="patient"
                className="lg:hidden"
                leftIcon={<Filter className="h-4 w-4" />}
                onClick={() => setMobileFiltersOpen((v) => !v)}
              >
                Filters
              </Button>
            </div>
          </div>

          <div className="relative flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Input
                placeholder="Search by doctor name, specialization, city, locality, or clinic..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                leftIcon={<Search className="h-4 w-4" />}
                portal="patient"
              />
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-30 mt-1 rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                  {suggestions.map((s) => (
                    <button
                      key={`${s.kind}-${s.label}`}
                      type="button"
                      onMouseDown={() => {
                        setSearchQuery(s.value);
                        setPage(1);
                        setShowSuggestions(false);
                      }}
                      className="flex w-full items-center justify-between px-3.5 py-2 text-left text-sm hover:bg-blue-50"
                    >
                      <span className="font-medium text-slate-900">{s.label}</span>
                      <span className="text-xs text-[#0284C7]">{s.kind}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              portal="patient"
              loading={locating}
              leftIcon={<Crosshair className="h-4 w-4" />}
              onClick={handleUseMyLocation}
            >
              Use My Location
            </Button>
          </div>

          <form onSubmit={handleGeocodeSearch} className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="Search address or city to center map (Geoapify)..."
              value={locationSearch}
              onChange={(e) => setLocationSearch(e.target.value)}
              leftIcon={<MapPin className="h-4 w-4" />}
              portal="patient"
              containerClassName="flex-1"
            />
            <Button
              type="submit"
              variant="secondary"
              portal="patient"
              loading={geocoding}
            >
              Set Map Location
            </Button>
          </form>

          {geocodeResults.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {geocodeResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setUserLocation({
                      latitude: item.latitude,
                      longitude: item.longitude,
                    });
                    setSortBy('distance_asc');
                    setPage(1);
                    setLocationNotice(`Map centered near ${item.label}.`);
                  }}
                  className="rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {locationNotice && (
            <Alert variant="info" onDismiss={() => setLocationNotice(null)}>
              {locationNotice}
            </Alert>
          )}
        </div>

        {error && (
          <Alert variant="error" title="Error loading directory">
            {error}
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Filter Sidebar */}
          <aside
            className={`lg:col-span-3 ${mobileFiltersOpen ? 'block' : 'hidden lg:block'}`}
          >
            <Card className="sticky top-20">
              <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-slate-100">
                <CardTitle className="text-base">Filters</CardTitle>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-[#2563EB] hover:underline"
                >
                  Reset all
                </button>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <Input
                  label="Specialization"
                  placeholder="e.g. Cardiology"
                  value={specialty}
                  onChange={(e) => {
                    setSpecialty(e.target.value);
                    setPage(1);
                  }}
                  portal="patient"
                />

                <Input
                  label="City"
                  placeholder="e.g. Austin"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setPage(1);
                  }}
                  portal="patient"
                />

                <Input
                  label="Locality / Area"
                  placeholder="e.g. Downtown"
                  value={locality}
                  onChange={(e) => {
                    setLocality(e.target.value);
                    setPage(1);
                  }}
                  portal="patient"
                />

                <Input
                  label="Max Consultation Fee ($)"
                  type="number"
                  min={0}
                  placeholder="e.g. 150"
                  value={maxFee}
                  onChange={(e) => {
                    setMaxFee(e.target.value);
                    setPage(1);
                  }}
                  portal="patient"
                />

                <Input
                  label="Min Experience (Years)"
                  type="number"
                  min={0}
                  placeholder="e.g. 5"
                  value={minExperience}
                  onChange={(e) => {
                    setMinExperience(e.target.value);
                    setPage(1);
                  }}
                  portal="patient"
                />

                <Select
                  label="Min Clinic Google Rating"
                  value={minRating}
                  onChange={(e) => {
                    setMinRating(e.target.value);
                    setPage(1);
                  }}
                  options={[
                    { value: '', label: 'Any rating' },
                    { value: '4.5', label: '4.5+ stars' },
                    { value: '4.0', label: '4.0+ stars' },
                    { value: '3.5', label: '3.5+ stars' },
                  ]}
                  portal="patient"
                />

                <Select
                  label="Sort By"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as DoctorSortOption);
                    setPage(1);
                  }}
                  options={[
                    { value: 'relevance', label: 'Relevance (Newest)' },
                    { value: 'experience_desc', label: 'Most Experienced' },
                    { value: 'fee_asc', label: 'Fee: Low to High' },
                    { value: 'fee_desc', label: 'Fee: High to Low' },
                    { value: 'rating_desc', label: 'Highest Clinic Rating' },
                    { value: 'distance_asc', label: 'Nearest Clinic' },
                  ]}
                  portal="patient"
                />

                <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={availableOnly}
                    onChange={(e) => {
                      setAvailableOnly(e.target.checked);
                      setPage(1);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                  />
                  <span>Has upcoming slot listed</span>
                </label>
              </CardContent>
            </Card>
          </aside>

          {/* Results Area */}
          <div className="lg:col-span-9 space-y-4">
            <div className="flex items-center justify-between text-xs sm:text-sm text-slate-600">
              <span>
                Showing <strong>{doctors.length}</strong> of{' '}
                <strong>{total}</strong> verified doctors
              </span>
              <span>
                Page {page} of {totalPages}
              </span>
            </div>

            {loading ? (
              <Card>
                <CardContent className="py-14 text-center text-sm text-slate-500">
                  Searching verified doctors...
                </CardContent>
              </Card>
            ) : doctors.length === 0 ? (
              <Card>
                <CardContent className="py-10">
                  <EmptyState
                    portal="patient"
                    icon={<Stethoscope className="h-6 w-6" />}
                    title="No verified doctors found"
                    description={
                      configured
                        ? 'Only admin-verified, active doctors appear in this directory. Try adjusting your filters or check back soon.'
                        : 'Supabase is not configured in this environment. Connect Supabase to search live verified doctors.'
                    }
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        portal="patient"
                        onClick={resetFilters}
                      >
                        Clear Filters
                      </Button>
                    }
                  />
                </CardContent>
              </Card>
            ) : viewMode === 'map' ? (
              <DoctorMapView
                doctors={doctors}
                userLocation={userLocation}
                selectedDoctorId={selectedMapDoctorId}
                onSelectDoctor={setSelectedMapDoctorId}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {doctors.map((doc) => {
                  const displayName = getDoctorDisplayName(doc);
                  const qualifications = [
                    doc.medical_degree,
                    doc.university,
                    doc.graduation_year ? String(doc.graduation_year) : null,
                  ].filter(Boolean);

                  const distanceKm =
                    userLocation && doc.latitude != null && doc.longitude != null
                      ? calculateDistanceKm(
                          userLocation.latitude,
                          userLocation.longitude,
                          doc.latitude,
                          doc.longitude
                        )
                      : null;

                  return (
                    <Card
                      key={doc.id}
                      hoverable
                      className="flex flex-col justify-between"
                    >
                      <CardContent className="pt-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            {doc.profile?.avatar_url ? (
                              <img
                                src={doc.profile.avatar_url}
                                alt={displayName}
                                className="h-12 w-12 shrink-0 rounded-full object-cover border border-blue-100"
                              />
                            ) : (
                              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-[#2563EB] border border-blue-100">
                                {getInitials(displayName)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <Link
                                href={`/doctors/${doc.id}`}
                                className="text-sm font-semibold text-slate-900 hover:text-[#2563EB] truncate block"
                              >
                                {displayName}
                              </Link>
                              <p className="text-xs font-medium text-[#0284C7]">
                                {doc.specialty} • {doc.years_experience} yrs exp.
                              </p>
                            </div>
                          </div>
                          <Badge variant="success" size="sm" dot>
                            Verified
                          </Badge>
                        </div>

                        {qualifications.length > 0 && (
                          <p className="text-xs text-slate-700 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                            {qualifications.join(' • ')}
                          </p>
                        )}

                        <div className="space-y-1 text-xs text-slate-600">
                          <p className="font-medium text-slate-800 flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                            <span className="truncate">
                              {doc.clinic_name || 'Verified Clinic'}
                              {doc.city ? ` • ${doc.city}` : ''}
                            </span>
                          </p>
                          {(doc.locality || doc.clinic_address) && (
                            <p className="text-[11px] text-slate-500 pl-5 truncate">
                              {[doc.locality, doc.clinic_address]
                                .filter(Boolean)
                                .join(', ')}
                            </p>
                          )}
                          {(doc.availability_summary || doc.next_available_slot) && (
                            <p className="text-[11px] text-emerald-700 flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                {doc.availability_summary ||
                                  `Next: ${formatDateTime(doc.next_available_slot)}`}
                              </span>
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <span className="text-sm font-bold text-[#2563EB]">
                            ${doc.consultation_fee ?? 100}
                            <span className="text-xs font-normal text-slate-500">
                              {' '}
                              / visit
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            {distanceKm !== null && (
                              <Badge variant="info" size="sm">
                                {formatDistanceKm(distanceKm)}
                              </Badge>
                            )}
                            {typeof doc.clinic_google_rating === 'number' && (
                              <span
                                title="Clinic Google Rating"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200"
                              >
                                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                                {doc.clinic_google_rating.toFixed(1)}
                              </span>
                            )}
                          </div>
                        </div>
                      </CardContent>

                      <div className="px-5 pb-5 flex flex-col gap-2">
                        <div className="flex gap-2">
                          <Link href={`/doctors/${doc.id}`} className="flex-1">
                            <Button
                              variant="outline"
                              size="sm"
                              fullWidth
                              portal="patient"
                            >
                              Profile
                            </Button>
                          </Link>
                          <Link
                            href={`/dashboard?bookDoctor=${doc.id}`}
                            className="flex-1"
                          >
                            <Button
                              variant="primary"
                              size="sm"
                              fullWidth
                              portal="patient"
                              leftIcon={<Calendar className="h-3.5 w-3.5" />}
                            >
                              Book
                            </Button>
                          </Link>
                        </div>
                        <a
                          href={buildOsmDirectionsUrl({
                            clinicName: doc.clinic_name,
                            address: doc.clinic_address || doc.city,
                            latitude: doc.latitude,
                            longitude: doc.longitude,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#2563EB]"
                        >
                          <ShieldCheck className="h-3 w-3 text-emerald-600" />
                          <span>Get Clinic Directions</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  portal="patient"
                  disabled={page <= 1}
                  leftIcon={<ChevronLeft className="h-4 w-4" />}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="text-xs font-medium text-slate-600">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  portal="patient"
                  disabled={page >= totalPages}
                  rightIcon={<ChevronRight className="h-4 w-4" />}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
