'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { PublicAlert } from '@/modules/alerts/types';

interface Props {
  alerts: PublicAlert[];
  selectedCoords: { lat: number; lng: number } | null;
  activeGeofence: { lat: number; lng: number; radius: number } | null;
  onPickLocation: (coords: { lat: number; lng: number }) => void;
}

export default function MapView({ alerts, selectedCoords, activeGeofence, onPickLocation }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([-33.4489, -70.6693], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    map.on('click', (e: L.LeafletMouseEvent) => {
      onPickLocation({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    // Garantiza renderizado correcto en desktop y mobile
    const timer = setTimeout(() => map.invalidateSize(), 150);
    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, [onPickLocation]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Renderizar alertas activas con radio de privacidad de 300 m
    alerts.forEach((a) => {
      L.circle([a.public_lat, a.public_lng], {
        radius: 300,
        color: '#E5484D',
        fillColor: '#FF7A45',
        fillOpacity: 0.18,
        weight: 2,
      })
        .bindPopup(
          `<strong>🐾 ${a.pet_name}</strong> (${a.species})<br/>${a.description || 'Sin señas'}<br/><small>Zona aproximada (300 m)</small>`
        )
        .addTo(group);
    });

    // Punto seleccionado para nuevo reporte
    if (selectedCoords) {
      L.circleMarker([selectedCoords.lat, selectedCoords.lng], {
        radius: 8,
        color: '#FF7A45',
        fillColor: '#FF7A45',
        fillOpacity: 0.9,
      })
        .bindTooltip('Ubicación seleccionada para reporte')
        .addTo(group);
    }

    // Cerco Geo-Fence recién activado (2 km)
    if (activeGeofence) {
      L.circle([activeGeofence.lat, activeGeofence.lng], {
        radius: activeGeofence.radius,
        color: '#1FA39A',
        dashArray: '6 6',
        fillOpacity: 0.08,
        weight: 2,
      }).addTo(group);
      map.flyTo([activeGeofence.lat, activeGeofence.lng], 14);
    }
  }, [alerts, selectedCoords, activeGeofence]);

  return <div ref={containerRef} className="h-[460px] w-full rounded-2xl border border-orange-200 shadow-sm z-0" />;
}
