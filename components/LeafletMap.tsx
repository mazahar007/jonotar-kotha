'use client';

import { useEffect, useRef } from 'react';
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

/**
 * Phase 29 — real map (Leaflet + OpenStreetMap tiles, no API key) replacing
 * the hand-drawn SVG. Incidents become coloured circle markers; clicking
 * one opens a popup and reports it back via onSelect. `focus` pans to a
 * marker chosen from the list beside the map.
 */
export default function LeafletMap({
  incidents,
  focus,
  onSelect,
}: {
  incidents: MapIncident[];
  focus: MapIncident | null;
  onSelect: (m: MapIncident) => void;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const markersRef = useRef<Map<number, import('leaflet').CircleMarker>>(new Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !boxRef.current || mapRef.current) return;
      const map = L.map(boxRef.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(map);
      const pts: [number, number][] = [];
      for (const m of incidents) {
        if (!m.lat || !m.lng) continue;
        const color = KIND_COLORS[m.kind] ?? '#3b82f6';
        const mk = L.circleMarker([m.lat, m.lng], {
          radius: 11,
          color: '#ffffff',
          weight: 3,
          fillColor: color,
          fillOpacity: 0.95,
        })
          .addTo(map)
          .bindPopup(`<b>${m.label.replace(/</g, '&lt;')}</b>`);
        mk.on('click', () => onSelectRef.current(m));
        markersRef.current.set(m.id, mk);
        pts.push([m.lat, m.lng]);
      }
      if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 16 });
      else map.setView(pts[0] ?? MYMENSINGH, 15);
      mapRef.current = map;
      // Click-to-zoom with the wheel only after the map is focused (page scroll stays smooth).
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

  useEffect(() => {
    if (!focus || !mapRef.current) return;
    mapRef.current.flyTo([focus.lat, focus.lng], 17, { duration: 0.6 });
    markersRef.current.get(focus.id)?.openPopup();
  }, [focus]);

  return <div ref={boxRef} className="h-full w-full" aria-label="এলাকার মানচিত্র" />;
}
