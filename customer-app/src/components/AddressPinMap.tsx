'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type Point = { lat: number; lng: number };

export default function AddressPinMap({ center, pin, onPick }: {
  center: Point;
  pin: Point | null;
  onPick: (point: Point) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.CircleMarker | null>(null);
  const initialCenter = useRef(center);
  const pick = useRef(onPick);

  useEffect(() => { pick.current = onPick; }, [onPick]);
  useEffect(() => {
    if (!element.current) return;
    const instance = L.map(element.current, { scrollWheelZoom: false, maxZoom: 19 })
      .setView(initialCenter.current, 13);
    map.current = instance;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(instance);
    instance.on('click', ({ latlng }: L.LeafletMouseEvent) => pick.current(latlng.wrap()));
    return () => { instance.remove(); map.current = null; marker.current = null; };
  }, []);

  const lat = pin?.lat;
  const lng = pin?.lng;
  useEffect(() => {
    if (!map.current) return;
    if (lat == null || lng == null) {
      marker.current?.remove();
      marker.current = null;
    } else if (marker.current) {
      marker.current.setLatLng([lat, lng]);
    } else {
      marker.current = L.circleMarker([lat, lng], {
        radius: 8, color: '#fff', weight: 2, fillColor: '#c2410c', fillOpacity: 1,
        interactive: false,
      }).addTo(map.current);
    }
  }, [lat, lng]);

  return <div className="space-y-2">
    <p className="text-xs text-neutral-600">Tap the map where the rider should arrive.</p>
    <div ref={element} aria-label="Delivery pin map" className="isolate h-52 overflow-hidden rounded-xl border border-neutral-200" />
    <button type="button" className="min-h-10 text-sm font-semibold text-orange-800"
      onClick={() => { if (map.current) onPick(map.current.getCenter().wrap()); }}>Place pin at map center</button>
  </div>;
}
