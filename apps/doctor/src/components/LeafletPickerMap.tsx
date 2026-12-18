'use client';

import * as React from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  MAP_ATTRIBUTION,
  MAP_TILE_URL,
} from '@/lib/map-config';

export interface LeafletPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number, lon: number) => void;
}

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'mediconnect-osm-pin',
    html: `<div style="width:20px;height:20px;border-radius:9999px;background:#059669;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

export function LeafletPickerMap({
  latitude,
  longitude,
  onChange,
}: LeafletPickerMapProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const markerRef = React.useRef<L.Marker | null>(null);
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  const [tileError, setTileError] = React.useState(false);

  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      latitude !== null && longitude !== null
        ? [latitude, longitude]
        : DEFAULT_MAP_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: latitude !== null && longitude !== null ? 14 : DEFAULT_MAP_ZOOM,
    });

    const tileLayer = L.tileLayer(MAP_TILE_URL, {
      attribution: MAP_ATTRIBUTION,
      maxZoom: 19,
    });

    tileLayer.on('tileerror', () => {
      setTileError(true);
    });

    tileLayer.addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lon = Number(e.latlng.lng.toFixed(6));
      onChangeRef.current(lat, lon);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude === null || longitude === null) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    if (markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
    } else {
      markerRef.current = L.marker([latitude, longitude], {
        icon: createPinIcon(),
      }).addTo(map);
    }

    map.setView([latitude, longitude], Math.max(map.getZoom(), 14), {
      animate: true,
    });
  }, [latitude, longitude]);

  return (
    <div className="space-y-1.5">
      {tileError ? (
        <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600">
          <p className="font-semibold text-slate-800">
            Map tiles could not be loaded
          </p>
          <p className="mt-1">
            You can still enter your clinic latitude and longitude manually
            below.
          </p>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="h-56 w-full rounded-xl border border-slate-200 z-0"
          aria-label="Clinic location map picker"
        />
      )}
      <p className="text-[11px] text-slate-500">
        Click anywhere on the OpenStreetMap view to pin or adjust your clinic
        coordinates. Map data &copy;{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-emerald-700"
        >
          OpenStreetMap
        </a>{' '}
        contributors.
      </p>
    </div>
  );
}
