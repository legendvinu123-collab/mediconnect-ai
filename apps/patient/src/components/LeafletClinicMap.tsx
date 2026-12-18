'use client';

import * as React from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Maximize2, MapPin } from 'lucide-react';
import type { Doctor } from '@mediconnect/shared-types';
import { Button } from '@mediconnect/shared-ui';
import { CLINIC_FOCUS_ZOOM, getMapTileConfig } from '@/lib/map-config';

export interface LeafletClinicMapProps {
  doctors: Doctor[];
  selectedDoctorId?: string | null;
  centerOverride?: { latitude: number; longitude: number } | null;
  onSelectDoctor?: (doctorId: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getDoctorDisplayName(doc: Doctor): string {
  const raw = doc.profile?.full_name?.trim() || 'Verified Specialist';
  return raw.toLowerCase().startsWith('dr.') ? raw : `Dr. ${raw}`;
}

function createClinicPinIcon(selected: boolean): L.DivIcon {
  const fill = selected ? '#1D4ED8' : '#2563EB';
  const size = selected ? 34 : 28;
  return L.divIcon({
    className: 'mediconnect-osm-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3" fill="#ffffff"/></svg>`,
  });
}

export function LeafletClinicMap({
  doctors,
  selectedDoctorId,
  centerOverride,
  onSelectDoctor,
}: LeafletClinicMapProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const markersLayerRef = React.useRef<L.LayerGroup | null>(null);
  const [tileError, setTileError] = React.useState(false);

  const doctorsWithCoords = React.useMemo(
    () =>
      doctors.filter(
        (d): d is Doctor & { latitude: number; longitude: number } =>
          typeof d.latitude === 'number' &&
          !Number.isNaN(d.latitude) &&
          typeof d.longitude === 'number' &&
          !Number.isNaN(d.longitude)
      ),
    [doctors]
  );

  // Initialize Leaflet map once
  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const config = getMapTileConfig();
    const map = L.map(containerRef.current, {
      center: config.defaultCenter,
      zoom: config.defaultZoom,
      zoomControl: true,
    });

    const tiles = L.tileLayer(config.tileUrl, {
      attribution: config.attribution,
      maxZoom: 19,
    });

    tiles.on('tileerror', () => {
      setTileError(true);
    });
    tiles.on('tileload', () => {
      setTileError(false);
    });

    tiles.addTo(map);
    const layerGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  const fitAllClinics = React.useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    if (doctorsWithCoords.length === 1) {
      const only = doctorsWithCoords[0];
      if (only) {
        map.setView([only.latitude, only.longitude], CLINIC_FOCUS_ZOOM);
      }
      return;
    }

    if (doctorsWithCoords.length > 1) {
      const bounds = L.latLngBounds(
        doctorsWithCoords.map((d) => [d.latitude, d.longitude] as [number, number])
      );
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      return;
    }

    if (centerOverride) {
      map.setView([centerOverride.latitude, centerOverride.longitude], 11);
    }
  }, [doctorsWithCoords, centerOverride]);

  // Update markers whenever doctors or selection changes
  React.useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    for (const doc of doctorsWithCoords) {
      const isSelected = doc.id === selectedDoctorId;
      const name = getDoctorDisplayName(doc);
      const address =
        [doc.clinic_name, doc.clinic_address, doc.locality, doc.city]
          .filter(Boolean)
          .join(', ') || 'Verified Clinic';

      const marker = L.marker([doc.latitude, doc.longitude], {
        icon: createClinicPinIcon(isSelected),
      });

      const popupHtml = `
        <div style="min-width:190px;font-family:Inter,system-ui,sans-serif;">
          <div style="font-weight:700;font-size:13px;color:#0f172a;">${escapeHtml(name)}</div>
          <div style="font-weight:600;font-size:12px;color:#0284C7;margin-top:2px;">${escapeHtml(doc.specialty)}</div>
          <div style="font-size:11px;color:#475569;margin-top:4px;line-height:1.4;">${escapeHtml(address)}</div>
          <a href="/doctors/${encodeURIComponent(doc.id)}" style="display:inline-block;margin-top:8px;font-size:12px;font-weight:600;color:#2563EB;text-decoration:none;">View Profile &rarr;</a>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        onSelectDoctor?.(doc.id);
      });
      marker.addTo(layer);

      if (isSelected) {
        marker.openPopup();
        map.setView([doc.latitude, doc.longitude], CLINIC_FOCUS_ZOOM);
      }
    }

    if (!selectedDoctorId) {
      fitAllClinics();
    }
  }, [doctorsWithCoords, selectedDoctorId, onSelectDoctor, fitAllClinics]);

  // Recenter when user picks a Geoapify location
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !centerOverride) return;
    map.setView([centerOverride.latitude, centerOverride.longitude], 12);
  }, [centerOverride]);

  return (
    <div className="relative w-full h-[360px] sm:h-[420px] bg-slate-100">
      <div ref={containerRef} className="h-full w-full z-0" />

      {doctorsWithCoords.length > 0 && (
        <div className="absolute right-3 top-3 z-[400]">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            portal="patient"
            leftIcon={<Maximize2 className="h-3.5 w-3.5" />}
            onClick={fitAllClinics}
            className="shadow-md bg-white/95 hover:bg-white"
          >
            Fit All Clinics
          </Button>
        </div>
      )}

      {doctorsWithCoords.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-[350] flex items-center justify-center bg-slate-900/5 p-4">
          <div className="rounded-xl border border-blue-200 bg-white/95 px-4 py-3 text-center shadow-sm max-w-xs">
            <MapPin className="mx-auto h-5 w-5 text-[#2563EB]" />
            <p className="mt-1 text-xs font-semibold text-slate-900">
              No clinic coordinates listed yet
            </p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Verified clinics without map coordinates still appear in the clinic list
              with OpenStreetMap search links.
            </p>
          </div>
        </div>
      )}

      {tileError && (
        <div className="absolute bottom-8 left-3 right-3 z-[400] rounded-lg border border-amber-200 bg-amber-50/95 px-3 py-2 text-xs text-amber-900 shadow-sm">
          Map tiles could not be loaded right now. Markers and OpenStreetMap directions
          remain available below.
        </div>
      )}
    </div>
  );
}
