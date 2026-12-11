import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';

export async function POST(req: Request) {
  try {
    const { alert_id, close_token, reunion_photo_url } = await req.json();
    if (!alert_id) return NextResponse.json({ error: 'alert_id es obligatorio' }, { status: 400 });

    const { data, error } = await supabaseAdmin.rpc('mark_alert_as_found', {
      p_alert_id: alert_id,
      p_close_token: close_token || null,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    if (reunion_photo_url) {
      await supabaseAdmin
        .from('lost_alerts')
        .update({ reunion_photo_url })
        .eq('id', alert_id);
    }

    return NextResponse.json(data);
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Error inesperado' }, { status: 500 });
  }
}
