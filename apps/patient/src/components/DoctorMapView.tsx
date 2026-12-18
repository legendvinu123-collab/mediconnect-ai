'use client';

import * as React from 'react';
import Link from 'next/link';
import { ExternalLink, MapPin, Navigation, Star } from 'lucide-react';
import type { Doctor } from '@mediconnect/shared-types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@mediconnect/shared-ui';
import {
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
  formatDistanceKm,
} from '@mediconnect/shared-utils';

export interface DoctorMapViewProps {
  doctors: Doctor[];
  userLocation?: { latitude: number; longitude: number } | null;
  selectedDoctorId?: string | null;
  onSelectDoctor?: (doctorId: string) => void;
}

function getValidMapsKey(): string | null {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  if (!key || key === 'your-google-maps-browser-key') return null;
  return key;
}

export function DoctorMapView({
  doctors,
  userLocation,
  selectedDoctorId,
  onSelectDoctor,
}: DoctorMapViewProps) {
  const mapsKey = getValidMapsKey();
  const activeDoctor =
    doctors.find((d) => d.id === selectedDoctorId) ?? doctors[0] ?? null;

  const mapQuery = activeDoctor
    ? activeDoctor.latitude != null && activeDoctor.longitude != null
      ? `${activeDoctor.latitude},${activeDoctor.longitude}`
      : [activeDoctor.clinic_name, activeDoctor.clinic_address, activeDoctor.city]
          .filter(Boolean)
          .join(', ')
    : '';

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="lg:col-span-7 overflow-hidden border-blue-200">
        <CardHeader className="border-b border-slate-100 bg-blue-50/40">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#2563EB]" />
              <CardTitle className="text-base">Clinic Map View</CardTitle>
            </div>
            <Badge variant={mapsKey ? 'success' : 'info'} size="sm">
              {mapsKey ? 'Google Maps Active' : 'Integration-Ready Map'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {mapsKey && mapQuery ? (
            <div className="aspect-[16/10] w-full bg-slate-100">
              <iframe
                title="Clinic Location Map"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapsKey)}&q=${encodeURIComponent(mapQuery)}`}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-blue-50/60 to-slate-50 px-6 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-[#2563EB]">
                <MapPin className="h-6 w-6" />
              </span>
              <div className="max-w-md space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  {activeDoctor
                    ? `${activeDoctor.clinic_name || 'Verified Clinic'}${activeDoctor.city ? ` — ${activeDoctor.city}` : ''}`
                    : 'Clinic Location Map'}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Interactive embedded map tiles activate automatically when{' '}
                  <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> is configured. Use{' '}
                  <strong>Get Directions</strong> on any clinic card to open turn-by-turn
                  navigation in Google Maps.
                </p>
              </div>
              {activeDoctor && (
                <a
                  href={buildGoogleMapsDirectionsUrl({
                    clinicName: activeDoctor.clinic_name,
                    address: activeDoctor.clinic_address || activeDoctor.city,
                    latitude: activeDoctor.latitude,
                    longitude: activeDoctor.longitude,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="primary"
                    size="sm"
                    portal="patient"
                    leftIcon={<Navigation className="h-3.5 w-3.5" />}
                  >
                    Open in Google Maps
                  </Button>
                </a>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="lg:col-span-5 space-y-3 max-h-[460px] overflow-y-auto pr-1">
        {doctors.map((doc) => {
          const distanceKm =
            userLocation && doc.latitude != null && doc.longitude != null
              ? calculateDistanceKm(
                  userLocation.latitude,
                  userLocation.longitude,
                  doc.latitude,
                  doc.longitude
                )
              : null;
          const isSelected = activeDoctor?.id === doc.id;
          const doctorName = doc.profile?.full_name
            ? doc.profile.full_name.toLowerCase().startsWith('dr.')
              ? doc.profile.full_name
              : `Dr. ${doc.profile.full_name}`
            : 'Verified Specialist';

          return (
            <div
              key={doc.id}
              onClick={() => onSelectDoctor?.(doc.id)}
              className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                isSelected
                  ? 'border-[#2563EB] bg-blue-50/50'
                  : 'border-slate-200 bg-white hover:border-blue-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {doctorName}
                  </p>
                  <p className="text-xs font-medium text-[#0284C7]">{doc.specialty}</p>
                </div>
                {distanceKm !== null && (
                  <Badge variant="info" size="sm">
                    {formatDistanceKm(distanceKm)}
                  </Badge>
                )}
              </div>

              <div className="mt-2 space-y-1 text-xs text-slate-600">
                <p className="font-medium text-slate-800">
                  {doc.clinic_name || 'Verified Partner Clinic'}
                </p>
                {(doc.clinic_address || doc.locality || doc.city) && (
                  <p className="text-slate-500">
                    {[doc.clinic_address, doc.locality, doc.city]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                )}
                {typeof doc.clinic_google_rating === 'number' && (
                  <p className="inline-flex items-center gap-1 text-amber-700 font-medium">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    <span>{doc.clinic_google_rating.toFixed(1)}</span>
                    {typeof doc.clinic_google_review_count === 'number' && (
                      <span className="text-slate-500 font-normal">
                        ({doc.clinic_google_review_count} Google clinic reviews)
                      </span>
                    )}
                  </p>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link href={`/doctors/${doc.id}`}>
                  <Button variant="outline" size="sm" portal="patient">
                    View Profile
                  </Button>
                </Link>
                <a
                  href={buildGoogleMapsDirectionsUrl({
                    clinicName: doc.clinic_name,
                    address: doc.clinic_address || doc.city,
                    latitude: doc.latitude,
                    longitude: doc.longitude,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                  >
                    Directions
                  </Button>
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
