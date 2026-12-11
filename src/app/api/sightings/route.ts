import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('sightings')
    .select('id, alert_id, photo_url, notes, direction_heading, lat, lng, ia_similarity_score, created_at')
    .eq('rejected_by_tutor', false)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ sightings: data ?? [] });
}

export async function POST(req: Request) {
  try {
    const { alert_id, photo_url, notes, direction_heading, lat, lng, ia_similarity_score } = await req.json();

    if (lat == null || lng == null) {
      return NextResponse.json({ error: 'Selecciona la ubicación del avistamiento en el mapa.' }, { status: 400 });
    }

    const { data: tenant } = await supabaseAdmin
      .from('tenants')
      .select('id')
      .eq('slug', 'santiago-centro')
      .single();

    if (!tenant) return NextResponse.json({ error: 'Tenant no configurado' }, { status: 500 });

    const pointWkt = `SRID=4326;POINT(${Number(lng)} ${Number(lat)})`;

    const { data, error } = await supabaseAdmin
      .from('sightings')
      .insert({
        tenant_id: tenant.id,
        alert_id: alert_id || null,
        photo_url: photo_url || null,
        notes: notes || null,
        direction_heading: direction_heading || null,
        lat: Number(lat),
        lng: Number(lng),
        location: pointWkt,
        ia_similarity_score: ia_similarity_score ?? null,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true, sighting: data }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Error inesperado' }, { status: 500 });
  }
}

// CA4: Rechazar coincidencia de IA para no repetir notificaciones falsas
export async function PATCH(req: Request) {
  const { sighting_id } = await req.json();
  if (!sighting_id) return NextResponse.json({ error: 'sighting_id requerido' }, { status: 400 });

  const { error } = await supabaseAdmin
    .from('sightings')
    .update({ rejected_by_tutor: true })
    .eq('id', sighting_id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
