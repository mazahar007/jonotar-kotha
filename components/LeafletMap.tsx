'use client';

import { useEffect, useImperativeHandle, useRef, type MutableRefObject } from 'react';
import 'leaflet/dist/leaflet.css';
import type { MapIncident } from '@/lib/types';

/** Marker colour per incident kind (hex — Leaflet draws outside Tailwind). */
export const KIND_COLORS: Record<string, string> = {
  flood: '#0ea5e9',
  women_safety: '#ec4899',
  road_broken: '#f97316',
  shelter: '#10b981',
  volunteer: '#8b5cf6',
};

const MYMENSINGH: [number, number] = [24.7471, 90.4203];

/** OpenStreetMap tiles (free, no key). Dark theme darkens them with a CSS filter (.jk-map in globals.css). */
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

export interface LeafletMapHandle {
  /** Ask for the visitor's location and show it on the map. */
  locate: () => void;
  /** Zoom out to show every visible marker. */
  fitAll: () => void;
}

/**
 * Real map (Leaflet + OpenStreetMap data) with coloured circle markers.
 * Clicking a marker reports it via onSelect; `focus` flies to a marker;
 * markers whose kind is in `hiddenKinds` are taken off the map. Tiles follow
 * the light/dark theme.
 */
export default function LeafletMap({
  incidents,
  focus,
  onSelect,
  hiddenKinds = [],
  onLocateError,
  handleRef,
}: {
  incidents: MapIncident[];
  focus: MapIncident | null;
  onSelect: (m: MapIncident) => void;
  hiddenKinds?: string[];
  onLocateError?: (msg: string) => void;
  /** Filled with locate()/fitAll() (a plain prop: next/dynamic does not forward refs). */
  handleRef?: MutableRefObject<LeafletMapHandle | null>;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const LRef = useRef<typeof import('leaflet') | null>(null);
  const tilesRef = useRef<import('leaflet').TileLayer | null>(null);
  const meRef = useRef<import('leaflet').CircleMarker | null>(null);
  const markersRef = useRef<Map<number, { mk: import('leaflet').CircleMarker; kind: string }>>(new Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onLocErrRef = useRef(onLocateError);
  onLocErrRef.current = onLocateError;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !boxRef.current || mapRef.current) return;
      LRef.current = L;
      const map = L.map(boxRef.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false });
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      tilesRef.current = L.tileLayer(TILE_URL, {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(map);
      const pts: [number, number][] = [];
      for (const m of incidents) {
        if (!m.lat || !m.lng) continue;
        const color = KIND_COLORS[m.kind] ?? '#3b82f6';
        const mk = L.circleMarker([m.lat, m.lng], {
          radius: 12,
          color: '#ffffff',
          weight: 3,
          fillColor: color,
          fillOpacity: 0.95,
        })
          .addTo(map)
          .bindTooltip(m.label.replace(/</g, '&lt;'), { direction: 'top', offset: [0, -10] });
        mk.on('click', () => onSelectRef.current(m));
        markersRef.current.set(m.id, { mk, kind: m.kind });
        pts.push([m.lat, m.lng]);
      }
      if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [56, 56], maxZoom: 16 });
      else map.setView(pts[0] ?? MYMENSINGH, 15);
      mapRef.current = map;
      // Wheel zoom only after the map is focused (page scroll stays smooth).
      map.on('focus', () => map.scrollWheelZoom.enable());
      map.on('blur', () => map.scrollWheelZoom.disable());
    })();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, [incidents]);

  // Show / hide markers by kind.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const { mk, kind } of markersRef.current.values()) {
      const hide = hiddenKinds.includes(kind);
      if (hide && map.hasLayer(mk)) mk.remove();
      if (!hide && !map.hasLayer(mk)) mk.addTo(map);
    }
  }, [hiddenKinds]);

  useEffect(() => {
    if (!focus || !mapRef.current) return;
    mapRef.current.flyTo([focus.lat, focus.lng], 17, { duration: 0.6 });
  }, [focus]);

  useImperativeHandle(handleRef, () => ({
    locate() {
      const map = mapRef.current;
      const L = LRef.current;
      if (!map || !L) return;
      if (!navigator.geolocation) {
        onLocErrRef.current?.('এই ব্রাউজারে অবস্থান জানা যায় না');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const ll: [number, number] = [pos.coords.latitude, pos.coords.longitude];
          meRef.current?.remove();
          meRef.current = L.circleMarker(ll, { radius: 9, color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 })
            .addTo(map)
            .bindTooltip('আপনি এখানে', { permanent: false });
          map.flyTo(ll, 16, { duration: 0.6 });
        },
        () => onLocErrRef.current?.('অবস্থান পাওয়া যায়নি — ব্রাউজারে লোকেশনের অনুমতি দিন'),
        { enableHighAccuracy: true, timeout: 10000 },
      );
    },
    fitAll() {
      const map = mapRef.current;
      const L = LRef.current;
      if (!map || !L) return;
      const pts = [...markersRef.current.values()].filter(({ mk }) => map.hasLayer(mk)).map(({ mk }) => mk.getLatLng());
      if (pts.length > 1) map.flyToBounds(L.latLngBounds(pts), { padding: [56, 56], maxZoom: 16, duration: 0.6 });
      else if (pts[0]) map.flyTo(pts[0], 15);
    },
  }));

  return <div ref={boxRef} className="jk-map h-full w-full" aria-label="এলাকার মানচিত্র" />;
}
