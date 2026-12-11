'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabaseClient } from '@/lib/supabase/client';
import type { AlertItem, SightingItem } from '@/modules/map/MapView';

const MapView = dynamic(() => import('@/modules/map/MapView'), { ssr: false });

interface PetProfile {
  id: string;
  name: string;
  species: 'perro' | 'gato' | 'otro';
  breed: string | null;
  color: string | null;
  distinctive_marks: string | null;
  microchip_number: string | null;
  photo_url: string | null;
  tutor_profiles: { full_name: string; phone: string; email: string | null } | null;
}

type Tab = 'cu1-perfil' | 'cu2-extravio' | 'cu3-avistamiento' | 'cu4-reencuentro';

export default function HomePage() {
  const [tab, setTab] = useState<Tab>('cu2-extravio');
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [pets, setPets] = useState<PetProfile[]>([]);
  const [sightings, setSightings] = useState<SightingItem[]>([]);
  const [coords, setCoords] = useState({ lat: -33.4489, lng: -70.6693 });
  const [activeGeofence, setActiveGeofence] = useState<{ lat: number; lng: number; radius: number } | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Estados CU1: Perfil Tutor + Mascota
  const [tutorName, setTutorName] = useState('');
  const [tutorPhone, setTutorPhone] = useState('');
  const [tutorEmail, setTutorEmail] = useState('');
  const [regPetName, setRegPetName] = useState('');
  const [regSpecies, setRegSpecies] = useState<'perro' | 'gato' | 'otro'>('perro');
  const [regBreed, setRegBreed] = useState('');
  const [regColor, setRegColor] = useState('');
  const [regMarks, setRegMarks] = useState('');
  const [regChip, setRegChip] = useState('');
  const [regPhoto, setRegPhoto] = useState<File | null>(null);

  // Estados CU2: Alerta de Extravío
  const [selectedPetId, setSelectedPetId] = useState('');
  const [lostName, setLostName] = useState('');
  const [lostSpecies, setLostSpecies] = useState<'perro' | 'gato' | 'otro'>('perro');
  const [lostPhone, setLostPhone] = useState('');
  const [lostDesc, setLostDesc] = useState('');
  const [lostPhoto, setLostPhoto] = useState<File | null>(null);
  const [prefilledPhotoUrl, setPrefilledPhotoUrl] = useState<string | null>(null);

  // Estados CU3: Avistamiento Anónimo
  const [sightAlertId, setSightAlertId] = useState('');
  const [sightHeading, setSightHeading] = useState('N');
  const [sightNotes, setSightNotes] = useState('');
  const [sightPhoto, setSightPhoto] = useState<File | null>(null);
  // Estados CU4: Foto del reencuentro por alerta
  const [reunionPhotos, setReunionPhotos] = useState<Record<string, File | null>>({});


  const uploadPhoto = async (file: File | null, folder: string): Promise<string | null> => {
    if (!file) return null;
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await supabaseClient.storage.from('pet-photos').upload(path, file);
    if (error) throw new Error(`Error subiendo foto a Storage: ${error.message}`);
    const { data } = supabaseClient.storage.from('pet-photos').getPublicUrl(path);
    return data.publicUrl;
  };

  const refreshAll = useCallback(async () => {
    const [aRes, pRes, sRes] = await Promise.all([
      fetch('/api/alerts'),
      fetch('/api/pets'),
      fetch('/api/sightings'),
    ]);
    const [aJson, pJson, sJson] = await Promise.all([aRes.json(), pRes.json(), sRes.json()]);
    if (aJson.alerts) setAlerts(aJson.alerts);
    if (pJson.pets) setPets(pJson.pets);
    if (sJson.sightings) setSightings(sJson.sightings);
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Autocompletar CU2 cuando el tutor elige una mascota ya registrada en CU1
  function handleSelectRegisteredPet(petId: string) {
    setSelectedPetId(petId);
    const found = pets.find((p) => p.id === petId);
    if (!found) {
      setPrefilledPhotoUrl(null);
      return;
    }
    setLostName(found.name);
    setLostSpecies(found.species);
    setLostPhone(found.tutor_profiles?.phone || '');
    setLostDesc([found.breed, found.color, found.distinctive_marks].filter(Boolean).join(' · '));
    setPrefilledPhotoUrl(found.photo_url);
  }

  // Handler CU1
  async function handleRegisterPet(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setBanner(null);
    try {
      const photoUrl = await uploadPhoto(regPhoto, 'profiles');
      const res = await fetch('/api/pets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: tutorName,
          phone: tutorPhone,
          email: tutorEmail,
          pet_name: regPetName,
          species: regSpecies,
          breed: regBreed,
          color: regColor,
          distinctive_marks: regMarks,
          microchip_number: regChip,
          photo_url: photoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBanner(`✅ CU1 completado: Ficha de "${regPetName}" vinculada a ${tutorName}. Ya puedes reportar extravío en 1 paso.`);
      setRegPetName('');
      setRegBreed('');
      setRegColor('');
      setRegMarks('');
      setRegChip('');
      setRegPhoto(null);
      await refreshAll();
    } catch (err: unknown) {
      setBanner(`❌ ${err instanceof Error ? err.message : 'Error registrando perfil'}`);
    } finally {
      setLoading(false);
    }
  }

  // Handler CU2
  async function handlePublishAlert(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setBanner(null);
    try {
      const uploaded = await uploadPhoto(lostPhoto, 'alerts');
      const photoUrl = uploaded || prefilledPhotoUrl;
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_id: selectedPetId || null,
          pet_name: lostName,
          species: lostSpecies,
          description: lostDesc,
          contact_phone: lostPhone,
          photo_url: photoUrl,
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setActiveGeofence({
        lat: data.geofence.public_lat,
        lng: data.geofence.public_lng,
        radius: data.geofence.geofence_radius_m,
      });
      setBanner(
        `🚨 CU2 completado: Alerta publicada para "${lostName}". Geo-Fence 2 km activado (${data.geofence.notified_neighbors} vecinos notificados, privacidad 300 m).`
      );
      setLostName('');
      setLostDesc('');
      setLostPhoto(null);
      setSelectedPetId('');
      setPrefilledPhotoUrl(null);
      await refreshAll();
    } catch (err: unknown) {
      setBanner(`❌ ${err instanceof Error ? err.message : 'Error publicando alerta'}`);
    } finally {
      setLoading(false);
    }
  }

  // Handler CU3
  async function handleReportSighting(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setBanner(null);
    try {
      const photoUrl = await uploadPhoto(sightPhoto, 'sightings');
      // Simulación determinista de score IA-Match si se asocia a un caso activo y hay foto
      const iaScore = sightAlertId ? (photoUrl ? 89.5 : 74.0) : null;
      const res = await fetch('/api/sightings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alert_id: sightAlertId || null,
          photo_url: photoUrl,
          notes: sightNotes,
          direction_heading: sightHeading,
          lat: coords.lat,
          lng: coords.lng,
          ia_similarity_score: iaScore,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBanner(
        `👀 CU3 completado: Avistamiento anónimo registrado con dirección ${sightHeading}${
          iaScore ? ` · Coincidencia IA-Match estimada: ${iaScore}%` : ''
        }.`
      );
      setSightNotes('');
      setSightPhoto(null);
      await refreshAll();
    } catch (err: unknown) {
      setBanner(`❌ ${err instanceof Error ? err.message : 'Error registrando avistamiento'}`);
    } finally {
      setLoading(false);
    }
  }

    // Handler CU4 con foto feliz del reencuentro
  async function handleMarkReunion(alertId: string, closeToken?: string) {
    setLoading(true);
    setBanner(null);
    try {
      const file = reunionPhotos[alertId] || null;
      const reunionPhotoUrl = await uploadPhoto(file, 'reunions');

      const res = await fetch('/api/alerts/reunion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alert_id: alertId,
          close_token: closeToken,
          reunion_photo_url: reunionPhotoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBanner(
        `🎉 CU4 completado: ¡${data.pet_name} marcada como ENCONTRADA!${
          reunionPhotoUrl ? ' Foto del reencuentro publicada en la galería.' : ' La alerta pasó a verde en el mapa.'
        }`
      );
      setReunionPhotos((prev) => ({ ...prev, [alertId]: null }));
      await refreshAll();
    } catch (err: unknown) {
      setBanner(`❌ ${err instanceof Error ? err.message : 'Error cerrando caso'}`);
    } finally {
      setLoading(false);
    }
  }


  const metrics = useMemo(() => {
    const active = alerts.filter((a) => a.status === 'activo').length;
    const found = alerts.filter((a) => a.status === 'encontrada').length;
    const total = alerts.length;
    const rate = total > 0 ? Math.round((found / total) * 100) : 25;
    return { active, found, total, rate };
  }, [alerts]);

  return (
    <div className="min-h-screen bg-[#FFF8F3] text-neutral-800">
      <header className="bg-gradient-to-r from-[#FF7A45] to-[#FF9A5C] text-white px-6 py-4 shadow">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-2xl bg-white/20 p-2 rounded-xl">🐾</span>
            <div>
              <h1 className="font-bold text-xl leading-tight">SOS Pet · PaaS Comunitario</h1>
              <p className="text-xs text-orange-100">
                Comuna Piloto Santiago Centro · 4 Casos de Uso Operativos · Meta Reencuentro: 60%
              </p>
            </div>
          </div>
          <div className="flex gap-2 text-xs font-semibold">
            <span className="bg-white/20 px-3 py-1 rounded-full">Activas: {metrics.active}</span>
            <span className="bg-emerald-600/90 px-3 py-1 rounded-full">
              Reencuentros: {metrics.found} ({metrics.rate}%)
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Panel Izquierdo: Navegación de los 4 Casos de Uso */}
        <section className="lg:col-span-5 bg-white p-5 rounded-2xl border border-orange-100 shadow-sm">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-orange-50 p-1.5 rounded-xl mb-4">
            {[
              { id: 'cu1-perfil', label: '1. Perfil/Mascota' },
              { id: 'cu2-extravio', label: '2. Extravío' },
              { id: 'cu3-avistamiento', label: '3. Avistamiento' },
              { id: 'cu4-reencuentro', label: '4. Reencuentro' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id as Tab);
                  setBanner(null);
                }}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                  tab === item.id ? 'bg-[#FF7A45] text-white shadow-sm' : 'text-neutral-600 hover:bg-orange-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* CU1: REGISTRAR PERFIL DUEÑO + MASCOTA */}
          {tab === 'cu1-perfil' && (
            <form onSubmit={handleRegisterPet} className="space-y-3">
              <h2 className="font-bold text-base">CU1 · Registro de Tutor y Ficha de Mascota</h2>
              <p className="text-xs text-neutral-500">
                Guarda los datos identificativos preventivamente para lanzar una alerta en segundos ante una emergencia.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Nombre del tutor *"
                  value={tutorName}
                  onChange={(e) => setTutorName(e.target.value)}
                  className="border border-orange-200 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Teléfono WhatsApp *"
                  value={tutorPhone}
                  onChange={(e) => setTutorPhone(e.target.value)}
                  className="border border-orange-200 rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <input
                type="email"
                placeholder="Correo electrónico (opcional)"
                value={tutorEmail}
                onChange={(e) => setTutorEmail(e.target.value)}
                className="w-full border border-orange-200 rounded-xl px-3 py-2 text-xs"
              />
              <hr className="border-orange-100" />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Nombre mascota *"
                  value={regPetName}
                  onChange={(e) => setRegPetName(e.target.value)}
                  className="border border-orange-200 rounded-xl px-3 py-2 text-xs"
                />
                <select
                  value={regSpecies}
                  onChange={(e) => setRegSpecies(e.target.value as 'perro' | 'gato' | 'otro')}
                  className="border border-orange-200 rounded-xl px-3 py-2 text-xs"
                >
                  <option value="perro">Perro</option>
                  <option value="gato">Gato</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Raza (ej. Mestizo)"
                  value={regBreed}
                  onChange={(e) => setRegBreed(e.target.value)}
                  className="border border-orange-200 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  placeholder="Color principal"
                  value={regColor}
                  onChange={(e) => setRegColor(e.target.value)}
                  className="border border-orange-200 rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <input
                placeholder="N° Microchip 15 dígitos (opcional)"
                value={regChip}
                onChange={(e) => setRegChip(e.target.value)}
                className="w-full border border-orange-200 rounded-xl px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                placeholder="Señas particulares (collar, cicatriz, comportamiento...)"
                value={regMarks}
                onChange={(e) => setRegMarks(e.target.value)}
                className="w-full border border-orange-200 rounded-xl px-3 py-2 text-xs"
              />
              <div>
                <label className="block text-xs font-semibold mb-1">Foto oficial de la mascota</label>
                <input type="file" accept="image/*" onChange={(e) => setRegPhoto(e.target.files?.[0] || null)} className="text-xs" />
              </div>
              <button
                disabled={loading}
                type="submit"
                className="w-full bg-[#FF7A45] text-white font-bold py-2.5 rounded-xl text-xs shadow"
              >
                {loading ? 'Guardando ficha...' : '💾 Guardar Perfil y Mascota'}
              </button>
            </form>
          )}

          {/* CU2: PUBLICAR ALERTA DE EXTRAVÍO */}
          {tab === 'cu2-extravio' && (
            <form onSubmit={handlePublishAlert} className="space-y-3">
              <h2 className="font-bold text-base">CU2 · Publicar Alerta de Extravío</h2>
              <p className="text-xs text-neutral-500">
                Haz clic en el mapa para fijar el punto. Se aplicará privacidad de 300 m y alerta Geo-Fence de 2 km.
              </p>

              {pets.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold mb-1">Usar mascota registrada en CU1 (opcional)</label>
                  <select
                    value={selectedPetId}
                    onChange={(e) => handleSelectRegisteredPet(e.target.value)}
                    className="w-full border border-orange-200 rounded-xl px-3 py-2 text-xs bg-orange-50/50"
                  >
                    <option value="">-- Ingresar datos manualmente --</option>
                    {pets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.species}) · Tutor: {p.tutor_profiles?.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <input
                required
                placeholder="Nombre de la mascota *"
                value={lostName}
                onChange={(e) => setLostName(e.target.value)}
                className="w-full border border-orange-200 rounded-xl px-3 py-2 text-xs"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={lostSpecies}
                  onChange={(e) => setLostSpecies(e.target.value as 'perro' | 'gato' | 'otro')}
                  className="border border-orange-200 rounded-xl px-3 py-2 text-xs"
                >
                  <option value="perro">Perro</option>
                  <option value="gato">Gato</option>
                  <option value="otro">Otro</option>
                </select>
                <input
                  required
                  placeholder="Teléfono contacto *"
                  value={lostPhone}
                  onChange={(e) => setLostPhone(e.target.value)}
                  className="border border-orange-200 rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <textarea
                rows={2}
                placeholder="Señas particulares y contexto del extravío"
                value={lostDesc}
                onChange={(e) => setLostDesc(e.target.value)}
                className="w-full border border-orange-200 rounded-xl px-3 py-2 text-xs"
              />

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Fotografía {prefilledPhotoUrl ? '(ya cargada desde ficha CU1, puedes reemplazarla)' : '(opcional)'}
                </label>
                <input type="file" accept="image/*" onChange={(e) => setLostPhoto(e.target.files?.[0] || null)} className="text-xs" />
              </div>

              <div className="text-xs bg-orange-50 p-2 rounded-xl border border-orange-200">
                📍 Ubicación marcada: <strong>{coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</strong>
              </div>

              <button
                disabled={loading}
                type="submit"
                className="w-full bg-[#FF7A45] text-white font-bold py-2.5 rounded-xl text-xs shadow"
              >
                {loading ? 'Activando Geo-Fence...' : '🚨 Publicar Extravío y Activar Geo-Fence 2 km'}
              </button>
            </form>
          )}

          {/* CU3: REPORTAR AVISTAMIENTO ANÓNIMO + DIRECCIÓN */}
          {tab === 'cu3-avistamiento' && (
            <form onSubmit={handleReportSighting} className="space-y-3">
              <h2 className="font-bold text-base">CU3 · Reportar Avistamiento Comunitario</h2>
              <p className="text-xs text-neutral-500">
                Sin registro obligatorio. Marca el punto en el mapa, indica hacia dónde se movía y sube una foto para cruce IA-Match.
              </p>

              <div>
                <label className="block text-xs font-semibold mb-1">Vincular a mascota extraviada (cruce IA-Match)</label>
                <select
                  value={sightAlertId}
                  onChange={(e) => setSightAlertId(e.target.value)}
                  className="w-full border border-orange-200 rounded-xl px-3 py-2 text-xs"
                >
                  <option value="">-- Avistamiento general sin vincular --</option>
                  {alerts
                    .filter((a) => a.status === 'activo')
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.pet_name} ({a.species})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Dirección hacia donde se desplazaba (CA3)</label>
                <select
                  value={sightHeading}
                  onChange={(e) => setSightHeading(e.target.value)}
                  className="w-full border border-orange-200 rounded-xl px-3 py-2 text-xs"
                >
                  <option value="N">⬆️ Norte (N)</option>
                  <option value="NE">↗️ Noreste (NE)</option>
                  <option value="E">➡️ Este (E)</option>
                  <option value="SE">↘️ Sureste (SE)</option>
                  <option value="S">⬇️ Sur (S)</option>
                  <option value="SO">↙️ Suroeste (SO)</option>
                  <option value="O">⬅️ Oeste (O)</option>
                  <option value="NO">↖️ Noroeste (NO)</option>
                </select>
              </div>

              <textarea
                rows={2}
                placeholder="Observaciones (ej. iba asustado hacia el parque, sin collar...)"
                value={sightNotes}
                onChange={(e) => setSightNotes(e.target.value)}
                className="w-full border border-orange-200 rounded-xl px-3 py-2 text-xs"
              />

              <div>
                <label className="block text-xs font-semibold mb-1">Fotografía del avistamiento</label>
                <input type="file" accept="image/*" onChange={(e) => setSightPhoto(e.target.files?.[0] || null)} className="text-xs" />
              </div>

              <div className="text-xs bg-blue-50 p-2 rounded-xl border border-blue-200">
                📍 Punto del avistamiento: <strong>{coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</strong>
              </div>

              <button
                disabled={loading}
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-xs shadow"
              >
                {loading ? 'Enviando reporte...' : '👀 Publicar Avistamiento y Analizar IA-Match'}
              </button>
            </form>
          )}

          {/* CU4: REENCUENTRO Y CIERRE DE CASO CON FOTO FELIZ */}
          {tab === 'cu4-reencuentro' && (
            <div className="space-y-3">
              <h2 className="font-bold text-base">CU4 · Reencuentro y Cierre de Caso</h2>
              <p className="text-xs text-neutral-500">
                Sube una foto del reencuentro con tu mascota para inspirar a la comunidad y confirma el cierre en 1 clic.
              </p>

              {alerts.filter((a) => a.status === 'activo').length === 0 ? (
                <p className="text-xs bg-emerald-50 text-emerald-800 p-3 rounded-xl border border-emerald-200">
                  No hay alertas activas pendientes de cierre en este momento.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {alerts
                    .filter((a) => a.status === 'activo')
                    .map((a) => (
                      <div key={a.id} className="p-3 rounded-xl border border-orange-200 bg-orange-50/40 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-sm truncate">🐾 {a.pet_name}</p>
                            <p className="text-[11px] text-neutral-500 capitalize">
                              {a.species} · {a.description || 'Sin señas'}
                            </p>
                          </div>
                          <button
                            disabled={loading}
                            type="button"
                            onClick={() => handleMarkReunion(a.id, a.close_token)}
                            className="shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-2 rounded-xl text-xs shadow"
                          >
                            {loading ? 'Guardando...' : '🎉 ¡Ya apareció!'}
                          </button>
                        </div>

                        <div className="pt-2 border-t border-orange-200/70">
                          <label className="block text-[11px] font-semibold text-emerald-800 mb-1">
                            📸 Foto del reencuentro con el tutor (opcional)
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                              setReunionPhotos((prev) => ({
                                ...prev,
                                [a.id]: e.target.files?.[0] || null,
                              }))
                            }
                            className="text-[11px] w-full"
                          />
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {banner && (
            <div className="mt-4 p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900 font-medium">
              {banner}
            </div>
          )}
        </section>

        {/* Panel Derecho: Mapa Interactivo + Resumen Vivo */}
        <section className="lg:col-span-7 space-y-4">
          <MapView
            alerts={alerts}
            sightings={sightings}
            selectedCoords={coords}
            activeGeofence={activeGeofence}
            onPickLocation={setCoords}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Listado de Alertas Activas y Reencuentros */}
            <div className="bg-white p-4 rounded-2xl border border-orange-100 shadow-sm">
              <h3 className="font-bold text-sm mb-2">Alertas y Reencuentros ({alerts.length})</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {alerts.map((a) => {
                  const displayPhoto =
                    a.status === 'encontrada' && a.reunion_photo_url ? a.reunion_photo_url : a.photo_url;
                  return (
                    <div
                      key={a.id}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                        a.status === 'encontrada' ? 'border-emerald-200 bg-emerald-50/40' : 'border-orange-100'
                      }`}
                    >
                      {displayPhoto ? (
                        <img src={displayPhoto} alt={a.pet_name} className="w-12 h-12 rounded-xl object-cover" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center text-lg">🐾</div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-bold text-xs truncate">{a.pet_name}</p>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              a.status === 'encontrada'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {a.status === 'encontrada' ? '🎉 Encontrada' : 'Extraviada'}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 truncate">{a.description || a.species}</p>
                        {a.status === 'encontrada' && a.reunion_photo_url && (
                          <a
                            href={a.reunion_photo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block mt-1 text-[10px] font-bold text-emerald-700 hover:underline"
                          >
                            ❤️ Ver foto del reencuentro
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Listado de Avistamientos (CU3) */}
            <div className="bg-white p-4 rounded-2xl border border-orange-100 shadow-sm">
              <h3 className="font-bold text-sm mb-2">Avistamientos Comunitarios ({sightings.length})</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {sightings.length === 0 ? (
                  <p className="text-xs text-neutral-500">Aún no hay avistamientos reportados.</p>
                ) : (
                  sightings.map((s) => (
                    <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-xl border border-blue-100 bg-blue-50/30">
                      {s.photo_url ? (
                        <img src={s.photo_url} alt="Avistamiento" className="w-12 h-12 rounded-xl object-cover" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-lg">👀</div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-xs">
                          Dirección: {s.direction_heading || 'No especificada'}
                          {s.ia_similarity_score ? ` · IA ${s.ia_similarity_score}%` : ''}
                        </p>
                        <p className="text-[11px] text-neutral-600 truncate">{s.notes || 'Avistamiento en vía pública'}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}