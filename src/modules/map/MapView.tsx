'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface AlertItem {
  id: string;
  pet_name: string;
  species: 'perro' | 'gato' | 'otro';
  description: string | null;
  photo_url: string | null;
  reunion_photo_url?: string | null;
  public_lat: number;
  public_lng: number;
  status: 'activo' | 'encontrada' | 'inactiva';
  close_token?: string;
}

export interface SightingItem {
  id: string;
  alert_id: string | null;
  photo_url: string | null;
  notes: string | null;
  direction_heading: string | null;
  lat: number;
  lng: number;
  ia_similarity_score: number | null;
}

const ARROWS: Record<string, string> = {
  N: '⬆️', NE: '↗️', E: '➡️', SE: '↘️', S: '⬇️', SO: '↙️', O: '⬅️', NO: '↖️',
};

interface Props {
  alerts: AlertItem[];
  sightings: SightingItem[];
  selectedCoords: { lat: number; lng: number };
  activeGeofence: { lat: number; lng: number; radius: number } | null;
  onPickLocation: (coords: { lat: number; lng: number }) => void;
}

export default function MapView({ alerts, sightings, selectedCoords, activeGeofence, onPickLocation }: Props) {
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

    // 1. Alertas de extravío (rojo) y Reencuentros (verde)
    alerts.forEach((a) => {
      const isFound = a.status === 'encontrada';
      L.circle([a.public_lat, a.public_lng], {
        radius: 300,
        color: isFound ? '#10B981' : '#E5484D',
        fillColor: isFound ? '#10B981' : '#FF7A45',
        fillOpacity: 0.2,
        weight: 2,
      })
        .bindPopup(
          `<strong>${isFound ? '🎉 Reencontrada:' : '🚨 Extraviada:'} ${a.pet_name}</strong> (${a.species})<br/>
           ${a.description || 'Sin señas adicionales'}<br/>
           <small>${isFound ? 'Caso cerrado con éxito' : 'Radio de privacidad: 300 m'}</small>`
        )
        .addTo(group);
    });

    // 2. Avistamientos comunitarios con flecha direccional (CU3)
    sightings.forEach((s) => {
      const arrow = s.direction_heading ? ARROWS[s.direction_heading] || '🧭' : '👀';
      L.circleMarker([s.lat, s.lng], {
        radius: 9,
        color: '#1D4ED8',
        fillColor: '#3B82F6',
        fillOpacity: 0.9,
        weight: 2,
      })
        .bindPopup(
          `<strong>${arrow} Avistamiento Comunitario</strong><br/>
           ${s.direction_heading ? `Dirección: <b>${s.direction_heading}</b><br/>` : ''}
           ${s.ia_similarity_score ? `Similitud IA-Match: <b>${s.ia_similarity_score}%</b><br/>` : ''}
           ${s.notes || 'Sin observaciones'}`
        )
        .addTo(group);
    });

    // 3. Punto actual seleccionado en el mapa
    L.circleMarker([selectedCoords.lat, selectedCoords.lng], {
      radius: 7,
      color: '#111827',
      fillColor: '#F59E0B',
      fillOpacity: 1,
    })
      .bindTooltip('Punto seleccionado')
      .addTo(group);

    // 4. Cerco Geo-Fence de 2 km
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
  }, [alerts, sightings, selectedCoords, activeGeofence]);

  return <div ref={containerRef} className="h-[460px] w-full rounded-2xl border border-orange-200 shadow-sm z-0" />;
}
