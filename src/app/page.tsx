'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import { supabaseClient } from '@/lib/supabase/client';
import type { PublicAlert } from '@/modules/alerts/types';

const MapView = dynamic(() => import('@/modules/map/MapView'), { ssr: false });

export default function HomePage() {
  const [alerts, setAlerts] = useState<PublicAlert[]>([]);
  const [petName, setPetName] = useState('');
  const [species, setSpecies] = useState<'perro' | 'gato' | 'otro'>('perro');
  const [description, setDescription] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: -33.4489, lng: -70.6693 });
  const [activeGeofence, setActiveGeofence] = useState<{ lat: number; lng: number; radius: number } | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadAlerts = useCallback(async () => {
    const res = await fetch('/api/alerts');
    const json = await res.json();
    if (json.alerts) setAlerts(json.alerts);
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setBanner(null);

    try {
      let photoUrl: string | null = null;
      if (photoFile) {
        const ext = photoFile.name.split('.').pop() || 'jpg';
        const path = `alerts/${Date.now()}.${ext}`;
        const { error: upErr } = await supabaseClient.storage.from('pet-photos').upload(path, photoFile);
        if (!upErr) {
          const { data } = supabaseClient.storage.from('pet-photos').getPublicUrl(path);
          photoUrl = data.publicUrl;
        }
      }

      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_name: petName,
          species,
          description,
          contact_phone: contactPhone,
          photo_url: photoUrl,
          lat: coords.lat,
          lng: coords.lng,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al publicar');

      setActiveGeofence({
        lat: data.geofence.public_lat,
        lng: data.geofence.public_lng,
        radius: data.geofence.geofence_radius_m,
      });
      setBanner(
        `🚨 Alerta publicada para ${petName}. Geo-Fence de 2 km activado: ${data.geofence.notified_neighbors} vecinos notificados (privacidad de 300 m aplicada).`
      );
      setPetName('');
      setDescription('');
      setPhotoFile(null);
      await loadAlerts();
    } catch (err: unknown) {
      setBanner(`❌ ${err instanceof Error ? err.message : 'Error inesperado'}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF8F3] text-neutral-800">
      <header className="bg-gradient-to-r from-[#FF7A45] to-[#FF9A5C] text-white px-6 py-4 shadow">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="text-2xl bg-white/20 p-2 rounded-xl">🐾</span>
            <div>
              <h1 className="font-bold text-xl leading-tight">SOS Pet · PaaS Comunitario</h1>
              <p className="text-xs text-orange-100">Tenant activo: Comuna Piloto Santiago Centro · Meta reencuentro 60%</p>
            </div>
          </div>
          <span className="text-xs font-semibold bg-white/20 px-3 py-1 rounded-full">
            v1.0 · Tracer Bullet en Producción
          </span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Formulario Vertical Slice #1 */}
        <section className="lg:col-span-5 bg-white p-5 rounded-2xl border border-orange-100 shadow-sm">
          <h2 className="font-bold text-lg mb-1">Publicar alerta de extravío</h2>
          <p className="text-xs text-neutral-500 mb-4">
            Haz clic en el mapa para fijar la última ubicación. La foto es opcional para publicar de inmediato.
          </p>

          <form onSubmit={handlePublish} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Nombre de la mascota *</label>
              <input
                required
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                placeholder="Ej: Canela"
                className="w-full border border-orange-200 rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Especie *</label>
                <select
                  value={species}
                  onChange={(e) => setSpecies(e.target.value as 'perro' | 'gato' | 'otro')}
                  className="w-full border border-orange-200 rounded-xl px-3 py-2 text-sm"
                >
                  <option value="perro">Perro</option>
                  <option value="gato">Gato</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Teléfono contacto *</label>
                <input
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+56 9 1234 5678"
                  className="w-full border border-orange-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Señas particulares</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="Color, collar, tamaño, comportamiento..."
                className="w-full border border-orange-200 rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Fotografía (opcional en emergencia)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                className="text-xs"
              />
            </div>

            <div className="text-xs bg-orange-50 p-2.5 rounded-xl border border-orange-200">
              📍 Coordenadas seleccionadas: <strong>{coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</strong>
            </div>

            <button
              disabled={loading}
              type="submit"
              className="w-full bg-[#FF7A45] hover:bg-[#e86835] text-white font-bold py-2.5 rounded-xl text-sm shadow transition disabled:opacity-50"
            >
              {loading ? 'Activando Geo-Fence...' : '🚨 Publicar alerta y activar Geo-Fence 2 km'}
            </button>
          </form>

          {banner && (
            <div className="mt-4 p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900 font-medium">
              {banner}
            </div>
          )}
        </section>

        {/* Mapa + Listado */}
        <section className="lg:col-span-7 space-y-4">
          <MapView
            alerts={alerts}
            selectedCoords={coords}
            activeGeofence={activeGeofence}
            onPickLocation={setCoords}
          />

          <div className="bg-white p-5 rounded-2xl border border-orange-100 shadow-sm">
            <h3 className="font-bold text-sm mb-3">Alertas activas en la red ({alerts.length})</h3>
            {alerts.length === 0 ? (
              <p className="text-xs text-neutral-500">Aún no hay alertas activas. Publica la primera para probar el Geo-Fence.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {alerts.map((a) => (
                  <div key={a.id} className="flex gap-3 p-3 rounded-xl border border-orange-100 bg-[#FFFCFA]">
                    {a.photo_url ? (
                      <img src={a.photo_url} alt={a.pet_name} className="w-14 h-14 rounded-xl object-cover" />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-orange-100 flex items-center justify-center text-xl">🐾</div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{a.pet_name}</p>
                      <p className="text-xs text-neutral-500 capitalize">{a.species}</p>
                      <p className="text-xs text-neutral-600 line-clamp-2 mt-0.5">{a.description || 'Sin descripción adicional'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}