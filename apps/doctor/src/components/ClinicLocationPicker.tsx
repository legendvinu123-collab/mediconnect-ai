'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { MapPin, Search, X } from 'lucide-react';
import { Alert, Button, Input } from '@mediconnect/shared-ui';
import type { GeocodeResultItem } from '@/app/api/geocode/route';

const LeafletPickerMap = dynamic(
  () => import('./LeafletPickerMap').then((mod) => mod.LeafletPickerMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-56 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
        Loading OpenStreetMap picker...
      </div>
    ),
  },
);

export interface ClinicLocationPickerProps {
  clinicName: string;
  clinicAddress: string;
  city: string;
  locality: string;
  latitude: number | null;
  longitude: number | null;
  onCoordinatesChange: (lat: number | null, lon: number | null) => void;
  onAddressFieldsDetected?: (city: string | null, locality: string | null) => void;
}

export function ClinicLocationPicker({
  clinicName,
  clinicAddress,
  city,
  locality,
  latitude,
  longitude,
  onCoordinatesChange,
  onAddressFieldsDetected,
}: ClinicLocationPickerProps) {
  const [lookupLoading, setLookupLoading] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [results, setResults] = React.useState<GeocodeResultItem[]>([]);

  async function handleLookup() {
    const query = [clinicName, clinicAddress, locality, city]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');

    if (!query) {
      setNotice(
        'Enter a clinic name, address, city, or locality first to look up coordinates.',
      );
      return;
    }

    setLookupLoading(true);
    setNotice(null);
    setResults([]);
    try {
      const res = await fetch(
        `/api/geocode?q=${encodeURIComponent(query)}`,
      );
      const data = (await res.json()) as {
        configured: boolean;
        results: GeocodeResultItem[];
        error?: string;
      };

      if (!data.configured) {
        setNotice(
          'Geoapify geocoding is not configured (GEOAPIFY_API_KEY). Click directly on the map below or enter latitude/longitude manually.',
        );
        return;
      }

      if (data.error) {
        setNotice(data.error);
        return;
      }

      if (data.results.length === 0) {
        setNotice(
          'No matching coordinates found. Try refining the address or pin your clinic directly on the map.',
        );
        return;
      }

      setResults(data.results);
    } catch {
      setNotice(
        'Unable to reach geocoding endpoint. Pin your clinic directly on the map or enter coordinates manually.',
      );
    } finally {
      setLookupLoading(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <MapPin className="h-4 w-4 text-emerald-600" />
            Clinic Map Pin &amp; Coordinates (OpenStreetMap)
          </p>
          <p className="text-xs text-slate-500">
            Used by patients to discover nearby verified clinics and get
            directions.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            portal="doctor"
            loading={lookupLoading}
            onClick={handleLookup}
            leftIcon={<Search className="h-3.5 w-3.5" />}
          >
            Lookup Clinic Coordinates
          </Button>
          {(latitude !== null || longitude !== null) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              portal="doctor"
              onClick={() => onCoordinatesChange(null, null)}
              leftIcon={<X className="h-3.5 w-3.5" />}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <Alert variant="info" onDismiss={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {results.length > 0 && (
        <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-white p-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
            Select Matching Location
          </p>
          <div className="space-y-1">
            {results.map((item, idx) => (
              <button
                key={`${item.latitude}-${item.longitude}-${idx}`}
                type="button"
                onClick={() => {
                  onCoordinatesChange(item.latitude, item.longitude);
                  onAddressFieldsDetected?.(item.city, item.locality);
                  setResults([]);
                }}
                className="w-full rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 cursor-pointer transition-colors"
              >
                <span className="font-medium">{item.formatted}</span>{' '}
                <span className="text-slate-400">
                  ({item.latitude.toFixed(4)}, {item.longitude.toFixed(4)})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <LeafletPickerMap
        latitude={latitude}
        longitude={longitude}
        onChange={(lat, lon) => onCoordinatesChange(lat, lon)}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          id="clinic-latitude"
          type="number"
          step="any"
          label="Latitude (Optional)"
          placeholder="e.g. 37.7749"
          portal="doctor"
          value={latitude === null ? '' : String(latitude)}
          onChange={(e) => {
            const v = e.target.value.trim();
            if (!v) {
              onCoordinatesChange(null, longitude);
              return;
            }
            const parsed = Number(v);
            if (Number.isFinite(parsed)) {
              onCoordinatesChange(parsed, longitude);
            }
          }}
        />
        <Input
          id="clinic-longitude"
          type="number"
          step="any"
          label="Longitude (Optional)"
          placeholder="e.g. -122.4194"
          portal="doctor"
          value={longitude === null ? '' : String(longitude)}
          onChange={(e) => {
            const v = e.target.value.trim();
            if (!v) {
              onCoordinatesChange(latitude, null);
              return;
            }
            const parsed = Number(v);
            if (Number.isFinite(parsed)) {
              onCoordinatesChange(latitude, parsed);
            }
          }}
        />
      </div>
    </div>
  );
}
