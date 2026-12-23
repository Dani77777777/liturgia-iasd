'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Funcao } from '@/types/database';
import { faltaMigracao } from '@/lib/acoes';
import { carregarEquipas } from '@/lib/consultas';
import { CultoEquipa, funcoesDaEscala } from '@/lib/escala-geral';
import { lembrado, lembrar } from '@/lib/memoria';
import { limitesDoTrimestre } from '@/lib/trimestre';

const POLL_MS = 15000;
const DEBOUNCE_MS = 200;

type Erro = 'falta-migracao' | 'sem-ligacao' | null;

interface Carregado {
    chave: string;
    cultos: CultoEquipa[];
    funcoes: Funcao[];
    erro: Erro;
}

/** Services of a quarter with their teams, and the roles of the schedule. Follows other people's changes. */
export function useEscalaGeral(igrejaId: number | null, trimestre: string) {
    const [carregado, setCarregado] = useState<Carregado | null>(null);
    const chave = `${igrejaId}|${trimestre}`;
    const pedido = useRef(0);
    /** The quarter that already has an answer on the screen. */
    const mostrado = useRef('');

    const recarregar = useCallback(async () => {
        if (!igrejaId) return;
        const este = ++pedido.current;
        const { desde, ate } = limitesDoTrimestre(trimestre);
        let novo: Carregado;
        try {
            const [f, cultos] = await Promise.all([
                // "na_escala" by name: this is what fails before the migration
                supabase.from('dbFuncoes').select('*').eq('igreja_id', igrejaId).eq('na_escala', true),
                carregarEquipas(igrejaId, desde, ate),
            ]);
            if (f.error) throw f.error;
            novo = { chave, cultos, funcoes: funcoesDaEscala(f.data), erro: null };
        } catch (e) {
            console.error('Erro ao carregar a escala:', e);
            novo = { chave, cultos: [], funcoes: [], erro: faltaMigracao(e as { code?: string }) ? 'falta-migracao' : 'sem-ligacao' };
        }
        // A newer one is on its way. But the first answer is shown at once, instead of waiting for the next.
        if (este !== pedido.current && mostrado.current === chave) return;
        mostrado.current = chave;
        if (!novo.erro) lembrar(`escala|${chave}`, novo);
        // Losing the connection for a moment keeps what is on the screen.
        setCarregado(atual => (novo.erro === 'sem-ligacao' && atual?.chave === chave && !atual.erro ? atual : novo.erro === 'sem-ligacao' ? lembrado<Carregado>(`escala|${chave}`) ?? novo : novo));
    }, [igrejaId, trimestre, chave]);

    useEffect(() => {
        if (!igrejaId) return;
        let timer: ReturnType<typeof setTimeout>;
        const agendar = (ms = DEBOUNCE_MS) => { clearTimeout(timer); timer = setTimeout(recarregar, ms); };
        agendar(0);

        let poll: ReturnType<typeof setInterval> | null = null;
        const parar = () => { if (poll) clearInterval(poll); poll = null; };

        // No filters: rows of the team don't have the church, and deleted rows only bring their id.
        const canal = supabase
            .channel(`escala-geral-${Math.random().toString(36).slice(2)}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'dbEventoCargos' }, () => agendar())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'dbEventos' }, () => agendar())
            .subscribe(estado => {
                if (estado === 'SUBSCRIBED') { parar(); agendar(); }
                else if (!poll) poll = setInterval(recarregar, POLL_MS);
            });

        const aoVoltar = () => { if (document.visibilityState === 'visible') agendar(); };
        document.addEventListener('visibilitychange', aoVoltar);
        return () => {
            clearTimeout(timer);
            parar();
            document.removeEventListener('visibilitychange', aoVoltar);
            supabase.removeChannel(canal);
        };
    }, [igrejaId, recarregar]);

    return useMemo(() => {
        const meu = carregado?.chave === chave ? carregado : lembrado<Carregado>(`escala|${chave}`);
        return { chave, aCarregar: !meu, cultos: meu?.cultos ?? [], funcoes: meu?.funcoes ?? [], erro: meu?.erro ?? null, recarregar };
    }, [carregado, chave, recarregar]);
}
