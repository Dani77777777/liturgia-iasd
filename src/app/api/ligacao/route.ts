// Tells the desktop app which Supabase this site uses, so one installer serves
// every installation: in Definições you only type the site's address.
// Both values are public (they ship in the site's JavaScript to every browser).

export const dynamic = 'force-dynamic';

export function GET() {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    if (!supabaseUrl || !supabaseAnonKey) {
        return Response.json({ erro: 'Site sem NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.' }, { status: 500 });
    }
    return Response.json(
        { app: 'liturgia-iasd', supabaseUrl, supabaseAnonKey },
        { headers: { 'Cache-Control': 'no-store' } },
    );
}
