import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('pets')
    .select('id, name, species, breed, color, distinctive_marks, microchip_number, photo_url, tutor_profiles(id, full_name, phone, email)')
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ pets: data ?? [] });
}

export async function POST(req: Request) {
  try {
    const { full_name, phone, email, pet_name, species, breed, color, distinctive_marks, microchip_number, photo_url } =
      await req.json();

    if (!full_name || !phone || !pet_name || !species) {
      return NextResponse.json(
        { error: 'Nombre del tutor, teléfono, nombre de mascota y especie son obligatorios.' },
        { status: 400 }
      );
    }

    const { data: tutor, error: tErr } = await supabaseAdmin
      .from('tutor_profiles')
      .upsert({ full_name, phone, email: email || null }, { onConflict: 'phone' })
      .select()
      .single();

    if (tErr) return NextResponse.json({ error: tErr.message }, { status: 500 });

    const { data: pet, error: pErr } = await supabaseAdmin
      .from('pets')
      .insert({
        tutor_id: tutor.id,
        name: pet_name,
        species,
        breed: breed || null,
        color: color || null,
        distinctive_marks: distinctive_marks || null,
        microchip_number: microchip_number || null,
        photo_url: photo_url || null,
      })
      .select()
      .single();

    if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 });

    return NextResponse.json({ ok: true, tutor, pet }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Error inesperado' }, { status: 500 });
  }
}
