import { supabase } from '@/lib/supabase';
import { EscalaItem, Evento, EventoCargo, Funcao } from '@/types/database';
import { CultoEquipa } from '@/lib/escala-geral';
import { SELECT_CARGOS, SELECT_ESCALA } from '@/hooks/use-evento';

export interface CultoCompleto {
    evento: Evento;
    escala: EscalaItem[];
    cargos: EventoCargo[];
}

/**
 * Services of a church between two dates ('yyyy-MM-dd', inclusive), each with
 * its schedule and team. `limite` caps the number of services, after leaving
 * out the first `saltar`.
 */
export async function carregarCultos(igrejaId: number, desde: string, ate?: string, limite?: number, saltar = 0): Promise<CultoCompleto[]> {
    let q = supabase.from('dbEventos').select('*').eq('igreja_id', igrejaId).gte('data', desde).order('data').order('id');
    if (ate) q = q.lte('data', ate);
    if (limite) q = q.range(saltar, saltar + limite - 1);
    const { data: eventos, error } = await q;
    if (error) throw error;
    if (!eventos?.length) return [];

    const ids = eventos.map(e => e.id);
    const [esc, car] = await Promise.all([
        supabase.from('dbEscalas').select(SELECT_ESCALA).in('evento_id', ids).order('ordem'),
        supabase.from('dbEventoCargos').select(SELECT_CARGOS).in('evento_id', ids).order('id'),
    ]);
    if (esc.error) throw esc.error;
    if (car.error) throw car.error;

    return eventos.map(evento => ({
        evento,
        escala: (esc.data || []).filter(i => i.evento_id === evento.id),
        cargos: (car.data || []).filter(c => c.evento_id === evento.id),
    }));
}

/** Same, but only the team of each service: what the general schedule needs. */
export async function carregarEquipas(igrejaId: number, desde: string, ate: string): Promise<CultoEquipa[]> {
    const { data: eventos, error } = await supabase.from('dbEventos').select('*')
        .eq('igreja_id', igrejaId).gte('data', desde).lte('data', ate).order('data').order('hora').order('id');
    if (error) throw error;
    if (!eventos?.length) return [];

    const { data: cargos, error: erroCargos } = await supabase.from('dbEventoCargos').select(SELECT_CARGOS)
        .in('evento_id', eventos.map(e => e.id)).order('id');
    if (erroCargos) throw erroCargos;
    return eventos.map(evento => ({ evento, cargos: (cargos || []).filter(c => c.evento_id === evento.id) }));
}

export async function funcoesDaIgreja(igrejaId: number): Promise<Funcao[]> {
    const { data, error } = await supabase.from('dbFuncoes').select('*').eq('igreja_id', igrejaId);
    if (error) throw error;
    return data ?? [];
}
