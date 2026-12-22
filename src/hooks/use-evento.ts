'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Evento, EscalaItem, EventoCargo } from '@/types/database';

export const SELECT_ESCALA = '*, membro:pessoa_id(id, nome), substituto:substituto_id(id, nome)';
export const SELECT_CARGOS = '*, funcao:funcao_id(*), membro:pessoa_id(id, nome), substituto:substituto_id(id, nome)';

const POLL_MS = 5000;
const DEBOUNCE_MS = 150;

/**
 * Loads an event with its schedule and staff roles and keeps them live via
 * Supabase Realtime. If Realtime can't connect, falls back to polling.
 */
export function useEvento(id: string | number | undefined) {
    const [evento, setEvento] = useState<Evento | null>(null);
    const [escala, setEscala] = useState<EscalaItem[]>([]);
    const [cargos, setCargos] = useState<EventoCargo[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchEvento = useCallback(async () => {
        if (!id) return;
        const { data, error } = await supabase.from('dbEventos').select('*').eq('id', id).single();
        if (!error) setEvento(data);
        else if (error.code === 'PGRST116') setEvento(null); // no such event (keep old data on network errors)
    }, [id]);

    // Local changes shown before Supabase confirms them (see `envio`). While any is
    // pending, or if one happened during a fetch, fetched schedules are stale and dropped.
    const versaoLocal = useRef(0);
    const emEnvio = useRef(0);

    const fetchEscala = useCallback(async () => {
        if (!id) return;
        const versao = versaoLocal.current;
        const { data, error } = await supabase.from('dbEscalas').select(SELECT_ESCALA).eq('evento_id', id).order('ordem');
        if (versao !== versaoLocal.current || emEnvio.current > 0) return;
        if (!error && data) setEscala(data);
    }, [id]);

    const envio = useMemo(() => ({
        /** Call right after an optimistic setEscala, before sending it. */
        iniciar: () => { versaoLocal.current++; emEnvio.current++; },
        /** Call when Supabase answered; returns true when nothing else is pending. */
        terminar: () => { emEnvio.current = Math.max(0, emEnvio.current - 1); return emEnvio.current === 0; },
    }), []);

    const fetchCargos = useCallback(async () => {
        if (!id) return;
        const { data, error } = await supabase.from('dbEventoCargos').select(SELECT_CARGOS).eq('evento_id', id).order('id');
        if (!error && data) setCargos(data);
    }, [id]);

    const refetch = useCallback(async () => {
        await Promise.all([fetchEvento(), fetchEscala(), fetchCargos()]);
    }, [fetchEvento, fetchEscala, fetchCargos]);

    // Keep latest fetchers for the realtime callbacks without resubscribing.
    const fetchers = useRef({ fetchEvento, fetchEscala, fetchCargos, refetch });
    useEffect(() => {
        fetchers.current = { fetchEvento, fetchEscala, fetchCargos, refetch };
    }, [fetchEvento, fetchEscala, fetchCargos, refetch]);

    useEffect(() => {
        if (!id) return;
        let cancelado = false;
        fetchers.current.refetch().finally(() => { if (!cancelado) setLoading(false); });

        // Several rows change at once when moving to the next item; batch them.
        const timers: Record<string, ReturnType<typeof setTimeout>> = {};
        const agendar = (chave: 'fetchEvento' | 'fetchEscala' | 'fetchCargos') => {
            clearTimeout(timers[chave]);
            timers[chave] = setTimeout(() => fetchers.current[chave](), DEBOUNCE_MS);
        };

        let poll: ReturnType<typeof setInterval> | null = null;
        const iniciarPolling = () => {
            if (poll) return;
            poll = setInterval(() => {
                fetchers.current.fetchEscala();
                fetchers.current.fetchCargos();
            }, POLL_MS);
        };
        const pararPolling = () => {
            if (poll) clearInterval(poll);
            poll = null;
        };

        const channel = supabase
            .channel(`evento-${id}-${Math.random().toString(36).slice(2)}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'dbEscalas', filter: `evento_id=eq.${id}` }, () => agendar('fetchEscala'))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'dbEventoCargos', filter: `evento_id=eq.${id}` }, () => agendar('fetchCargos'))
            // Deleted rows only bring their id, so the filter above never matches them.
            .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'dbEventoCargos' }, () => agendar('fetchCargos'))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'dbEventos', filter: `id=eq.${id}` }, () => agendar('fetchEvento'))
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    pararPolling();
                    fetchers.current.refetch(); // catch anything missed while connecting
                } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                    iniciarPolling();
                }
            });

        // Tabs in the background can miss events; refresh when they come back.
        const aoVoltar = () => { if (document.visibilityState === 'visible') fetchers.current.refetch(); };
        document.addEventListener('visibilitychange', aoVoltar);

        return () => {
            cancelado = true;
            Object.values(timers).forEach(clearTimeout);
            pararPolling();
            document.removeEventListener('visibilitychange', aoVoltar);
            supabase.removeChannel(channel);
        };
    }, [id]);

    return { evento, escala, cargos, loading, setEvento, setEscala, setCargos, refetch, fetchEscala, fetchCargos, envio };
}
