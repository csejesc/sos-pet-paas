import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: 'Faltan variables de entorno de Supabase en Vercel.' },
      { status: 500 }
    );
  }

  const { data, error } = await supabaseAdmin
    .from('lost_alerts')
    .select('id, pet_id, pet_name, species, description, photo_url, public_lat, public_lng, status, close_token, created_at, found_at')
    .in('status', ['activo', 'encontrada'])
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ alerts: data ?? [] });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { pet_id, pet_name, species, description, contact_phone, photo_url, lat, lng, tenant_slug } = body;

    if (!pet_name || !species || !contact_phone || lat == null || lng == null) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios (nombre, especie, teléfono o ubicación).' },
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

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    if (pet_id && data?.alert_id) {
      await supabaseAdmin.from('lost_alerts').update({ pet_id }).eq('id', data.alert_id);
    }

    return NextResponse.json({ ok: true, geofence: data }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error inesperado' },
      { status: 500 }
    );
  }
}