'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AvisoAberto, MensagensIgreja } from '@/types/database';
import { faltaMigracao } from '@/lib/acoes';
import { TEXTOS_INICIAIS, TextosAviso } from '@/lib/avisos';

interface Dados {
    chave: string;
    avisos: Map<string, AvisoAberto>;
    textos: TextosAviso;
    /** By member; null when the table doesn't exist yet (writing isn't closed). */
    telefones: Map<number, string> | null;
    erro: boolean;
}

/** Who was already told in this period, the church's message texts and the phone numbers this person may see. */
export function useAvisos(igrejaId: number, periodo: string, membroIds: number[]) {
    const [dados, setDados] = useState<Dados | null>(null);
    const chave = `${igrejaId}|${periodo}`;
    // Whose numbers a "responsável" may see depends on who is assigned: read again when that changes.
    const ids = [...membroIds].sort((a, b) => a - b).join(',');

    const recarregar = useCallback(async () => {
        const [a, m, t] = await Promise.all([
            supabase.from('dbLiturgiaAvisos').select('*').eq('igreja_id', igrejaId).eq('periodo', periodo),
            supabase.from('dbLiturgiaMensagens').select('*').eq('igreja_id', igrejaId).maybeSingle(),
            supabase.from('dbLiturgiaTelefones').select('membro_id, telefone').in('membro_id', ids ? ids.split(',').map(Number) : []),
        ]);
        const semTelefones = faltaMigracao(t.error);
        const erro = a.error ?? m.error ?? (semTelefones ? null : t.error);
        if (erro) {
            console.error('Erro ao carregar os avisos:', erro.message);
            setDados(atual => (atual?.chave === chave ? atual : { chave, avisos: new Map(), textos: TEXTOS_INICIAIS, telefones: null, erro: true }));
            return;
        }
        const guardados = m.data as MensagensIgreja | null;
        setDados({
            chave,
            avisos: new Map((a.data as AvisoAberto[]).map(x => [x.pessoa_chave, x])),
            textos: {
                trimestre: guardados?.texto_trimestre || TEXTOS_INICIAIS.trimestre,
                lembrete: guardados?.texto_lembrete || TEXTOS_INICIAIS.lembrete,
                assinatura: guardados?.assinatura || TEXTOS_INICIAIS.assinatura,
            },
            telefones: semTelefones ? null : new Map((t.data ?? []).map(x => [x.membro_id as number, x.telefone as string])),
            erro: false,
        });
    }, [igrejaId, periodo, ids, chave]);

    useEffect(() => {
        let timer = setTimeout(recarregar, 0);
        const agendar = () => { clearTimeout(timer); timer = setTimeout(recarregar, 200); };
        const canal = supabase
            .channel(`avisos-${igrejaId}-${Math.random().toString(36).slice(2)}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'dbLiturgiaAvisos' }, agendar)
            .subscribe();
        const aoVoltar = () => { if (document.visibilityState === 'visible') agendar(); };
        document.addEventListener('visibilitychange', aoVoltar);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', aoVoltar);
            supabase.removeChannel(canal);
        };
    }, [igrejaId, recarregar]);

    return { dados: dados?.chave === chave ? dados : null, recarregar };
}
