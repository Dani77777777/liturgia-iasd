// Who to ask for help. The name and phone are in the server's settings, not in
// the code or in the site's JavaScript, and only go to people signed in.

import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const cabecalhos = { 'Cache-Control': 'no-store' };
    const nome = process.env.AJUDA_NOME?.trim() || null;
    const telefone = process.env.AJUDA_TELEFONE?.trim() || null;
    if (!nome && !telefone) return Response.json({ nome: null, telefone: null }, { headers: cabecalhos });

    const chave = request.headers.get('authorization')?.replace(/^Bearer /i, '');
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '', { auth: { persistSession: false } });
    const { data, error } = chave ? await supabase.auth.getUser(chave) : { data: null, error: true };
    if (error || !data?.user) return Response.json({ erro: 'Precisa de entrar.' }, { status: 401, headers: cabecalhos });
    return Response.json({ nome, telefone }, { headers: cabecalhos });
}
