'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LiturgiaConfig } from '@/types/database';

export const CONFIG_PADRAO: Omit<LiturgiaConfig, 'igreja_id'> = {
    logo_url: null,
    cor_fundo: '#000000',
    cor_texto: '#ffffff',
    cor_destaque: '#facc15',
    mostrar_relogio: true,
    mostrar_seguinte: true,
    mensagem_espera: null,
};

/**
 * Projection look for a church. Falls back to the defaults when nothing is
 * saved yet (or the table doesn't exist before the migration).
 */
export function useLiturgiaConfig(igrejaId: number | null | undefined, { live = false } = {}) {
    const [config, setConfig] = useState<LiturgiaConfig | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!igrejaId) return;
        const carregar = async () => {
            const { data } = await supabase.from('dbLiturgiaConfig').select('*').eq('igreja_id', igrejaId).maybeSingle();
            setConfig({ ...CONFIG_PADRAO, igreja_id: igrejaId, ...(data || {}) });
            setLoading(false);
        };
        carregar();

        if (!live) return;
        const channel = supabase
            .channel(`config-${igrejaId}-${Math.random().toString(36).slice(2)}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'dbLiturgiaConfig', filter: `igreja_id=eq.${igrejaId}` }, carregar)
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [igrejaId, live]);

    return { config, setConfig, loading };
}
