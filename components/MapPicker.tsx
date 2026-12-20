'use client';

import { useEffect, useImperativeHandle, useRef, type MutableRefObject } from 'react';
import 'leaflet/dist/leaflet.css';
import type { MapIncident } from '@/lib/types';
import { KIND_COLOR } from '@/lib/map-kinds';

export interface MapPickerHandle {
  flyTo: (lat: number, lng: number, zoom?: number) => void;
  locate: () => void;
}

const BANGLADESH: [number, number] = [23.8, 90.4];

/**
 * A map where the admin clicks to put a pin: shows the existing pins (small), the spot being placed (big ring),
 * and calls onPick(lat, lng) on every click on the map. Clicking an existing pin calls onEdit(pin).
 */
export default function MapPicker({
  pins,
  picked,
  pickedColor,
  onPick,
  onEdit,
  onLocateError,
  handleRef,
}: {
  pins: MapIncident[];
  picked: { lat: number; lng: number } | null;
  pickedColor: string;
  onPick: (lat: number, lng: number) => void;
  onEdit?: (m: MapIncident) => void;
  onLocateError?: (m: string) => void;
  handleRef?: MutableRefObject<MapPickerHandle | null>;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const LRef = useRef<typeof import('leaflet') | null>(null);
  const pinLayer = useRef<import('leaflet').LayerGroup | null>(null);
  const pickRef = useRef<import('leaflet').CircleMarker | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const onEditRef = useRef(onEdit);
  onEditRef.current = onEdit;
  const locErr = useRef(onLocateError);
  locErr.current = onLocateError;
  const pinsRef = useRef(pins);
  pinsRef.current = pins;

  // create the map once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !boxRef.current || mapRef.current) return;
      LRef.current = L;
      const map = L.map(boxRef.current, { zoomControl: false, scrollWheelZoom: true });
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
      pinLayer.current = L.layerGroup().addTo(map);
      map.setView(BANGLADESH, 7);
      map.on('click', (e) => onPickRef.current(e.latlng.lat, e.latlng.lng));
      mapRef.current = map;
      drawPins();
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      pickRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drawPins() {
    const L = LRef.current;
    const layer = pinLayer.current;
    if (!L || !layer) return;
    layer.clearLayers();
    for (const m of pinsRef.current) {
      if (!m.lat || !m.lng) continue;
      const mk = L.circleMarker([m.lat, m.lng], { radius: 8, color: '#fff', weight: 2, fillColor: KIND_COLOR[m.kind] ?? '#3b82f6', fillOpacity: m.status === 'hidden' ? 0.35 : 0.95 })
        .bindTooltip(m.label.replace(/</g, '&lt;'), { direction: 'top', offset: [0, -8] });
      mk.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onEditRef.current?.(m);
      });
      mk.addTo(layer);
    }
  }
  useEffect(drawPins, [pins]);

  // the spot being placed
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    pickRef.current?.remove();
    pickRef.current = null;
    if (!picked) return;
    pickRef.current = L.circleMarker([picked.lat, picked.lng], { radius: 14, color: pickedColor, weight: 4, fillColor: pickedColor, fillOpacity: 0.35 }).addTo(map);
  }, [picked, pickedColor]);

  useImperativeHandle(handleRef, () => ({
    flyTo(lat, lng, zoom = 16) {
      mapRef.current?.flyTo([lat, lng], zoom, { duration: 0.6 });
    },
    locate() {
      if (!navigator.geolocation) return locErr.current?.('এই ব্রাউজারে অবস্থান জানা যায় না');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          mapRef.current?.flyTo([pos.coords.latitude, pos.coords.longitude], 17, { duration: 0.6 });
          onPickRef.current(pos.coords.latitude, pos.coords.longitude);
        },
        () => locErr.current?.('অবস্থান পাওয়া যায়নি — ব্রাউজারে লোকেশনের অনুমতি দিন'),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    },
  }));

  return <div ref={boxRef} className="jk-map h-full w-full cursor-crosshair" aria-label="পিন বসানোর মানচিত্র" data-testid="map-picker" />;
}
