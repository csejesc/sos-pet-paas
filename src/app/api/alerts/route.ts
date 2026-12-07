import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('lost_alerts')
    .select('id, pet_name, species, description, photo_url, public_lat, public_lng, status, created_at')
    .eq('status', 'activo')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ alerts: data ?? [] });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { pet_name, species, description, contact_phone, photo_url, lat, lng, tenant_slug } = body;

    if (!pet_name || !species || !contact_phone || lat == null || lng == null) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios (nombre, especie, contacto o ubicación).' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin.rpc('create_lost_alert_with_geofence', {
      p_tenant_slug: tenant_slug || 'santiago-centro',
      p_pet_name: pet_name,
      p_species: species,
      p_description: description || '',
      p_contact_phone: contact_phone,
      p_photo_url: photo_url || null,
      p_lat: Number(lat),
      p_lng: Number(lng),
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, geofence: data }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error inesperado';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
