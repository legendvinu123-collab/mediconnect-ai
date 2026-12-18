'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import type { Doctor } from '@mediconnect/shared-types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@mediconnect/shared-ui';
import {
  buildOsmDirectionsUrl,
  calculateDistanceKm,
  formatDistanceKm,
} from '@mediconnect/shared-utils';

const LeafletClinicMap = dynamic(
  () => import('./LeafletClinicMap').then((mod) => mod.LeafletClinicMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[360px] sm:h-[420px] items-center justify-center bg-blue-50/50 text-xs text-slate-500">
        Loading interactive OpenStreetMap view...
      </div>
    ),
  }
);

export interface DoctorMapViewProps {
  doctors: Doctor[];
  userLocation?: { latitude: number; longitude: number } | null;
  selectedDoctorId?: string | null;
  onSelectDoctor?: (doctorId: string) => void;
}

export function DoctorMapView({
  doctors,
  userLocation,
  selectedDoctorId,
  onSelectDoctor,
}: DoctorMapViewProps) {
  const activeDoctor =
    doctors.find((d) => d.id === selectedDoctorId) ?? doctors[0] ?? null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="lg:col-span-7 overflow-hidden border-blue-200">
        <CardHeader className="border-b border-slate-100 bg-blue-50/40">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#2563EB]" />
              <CardTitle className="text-base">Clinic Map View</CardTitle>
            </div>
            <Badge variant="info" size="sm">
              OpenStreetMap + Leaflet
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <LeafletClinicMap
            doctors={doctors}
            selectedDoctorId={selectedDoctorId}
            centerOverride={userLocation}
            onSelectDoctor={onSelectDoctor}
          />
          {activeDoctor && (
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-white px-4 py-2.5 text-xs">
              <span className="text-slate-600 truncate">
                Selected:{' '}
                <strong className="text-slate-900">
                  {activeDoctor.clinic_name || 'Verified Clinic'}
                </strong>
              </span>
              <a
                href={buildOsmDirectionsUrl({
                  clinicName: activeDoctor.clinic_name,
                  address: activeDoctor.clinic_address || activeDoctor.city,
                  latitude: activeDoctor.latitude,
                  longitude: activeDoctor.longitude,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#2563EB] hover:underline"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>OpenStreetMap Directions</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="lg:col-span-5 space-y-3 max-h-[480px] overflow-y-auto pr-1">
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
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link href={`/doctors/${doc.id}`}>
                  <Button variant="outline" size="sm" portal="patient">
                    View Profile
                  </Button>
                </Link>
                <a
                  href={buildOsmDirectionsUrl({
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
