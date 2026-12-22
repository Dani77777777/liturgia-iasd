import { supabase } from '@/lib/supabase';
import { Evento, LiturgiaModelo } from '@/types/database';
import { faltaMigracao } from '@/lib/acoes';
import { participantesDeSlots, slotsDoModelo } from '@/lib/participantes';

interface NovosCultos {
    igrejaId: number;
    /** With its `cargos` (dbModeloCargos) loaded. */
    modelo: LiturgiaModelo;
    /** 'yyyy-MM-dd', one service each. */
    datas: string[];
    /** 'HH:MM' or empty. */
    hora?: string;
    /** Defaults to the model's name. */
    titulo?: string;
}

/** One place per person the model asks for: quantity 3 gives 3 rows. */
export function lugaresDoModelo(modelo: Pick<LiturgiaModelo, 'cargos'>): number[] {
    return (modelo.cargos ?? []).flatMap(c => Array<number>(Math.max(1, c.quantidade ?? 1)).fill(c.funcao_id));
}

async function apagarCultos(ids: number[]) {
    if (!ids.length) return;
    await supabase.from('dbEscalas').delete().in('evento_id', ids);
    await supabase.from('dbEventoCargos').delete().in('evento_id', ids);
    await supabase.from('dbEventos').delete().in('id', ids);
}

/**
 * Create services from a model: the event, its schedule and its team. Throws
 * (leaving nothing behind) if the events or schedules can't be created;
 * `semEquipa` tells that only the team is missing.
 */
export async function criarCultos({ igrejaId, modelo, datas, hora, titulo }: NovosCultos): Promise<{ eventos: Evento[]; semEquipa: boolean }> {
    if (!datas.length) return { eventos: [], semEquipa: false };

    // 1. Events (retry without "hora" if the migration hasn't run yet)
    const base = datas.map(data => ({ igreja_id: igrejaId, data, titulo: titulo?.trim() || modelo.nome, modelo_id: modelo.id }));
    let res = await supabase.from('dbEventos').insert(hora ? base.map(b => ({ ...b, hora })) : base).select();
    if (res.error && hora && faltaMigracao(res.error)) res = await supabase.from('dbEventos').insert(base).select();
    if (res.error) throw res.error;
    const eventos = res.data as Evento[];

    // 2. Copy the model items into each schedule
    if (modelo.itens?.length) {
        const linhas = eventos.flatMap(evento => modelo.itens.map((item, index) => ({
            evento_id: evento.id,
            ordem: index + 1,
            titulo: item.titulo,
            tipo: item.tipo,
            observacoes: item.instrucoes || null,
            musica: item.musica_fixa || null,
            duracao: item.duracao || null,
            hora_fim_fixa: item.hora_fim_fixa || null,
            pessoa_id: null,
            participantes: item.tipo === 'seccao' ? [] : participantesDeSlots(slotsDoModelo(item)),
        })));
        let { error } = await supabase.from('dbEscalas').insert(linhas);
        if (error && faltaMigracao(error)) {
            // Before the participants migration: old single-person columns only
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            ({ error } = await supabase.from('dbEscalas').insert(linhas.map(({ participantes: _p, ...resto }) => resto)));
        }
        if (error) {
            await apagarCultos(eventos.map(e => e.id));
            throw error;
        }
    }

    // 3. Copy the model's team
    const lugares = lugaresDoModelo(modelo);
    if (!lugares.length) return { eventos, semEquipa: false };
    const { error } = await supabase.from('dbEventoCargos').insert(
        eventos.flatMap(evento => lugares.map(funcao_id => ({ evento_id: evento.id, funcao_id })))
    );
    if (error) console.error('Error creating event roles:', error);
    return { eventos, semEquipa: !!error };
}

/**
 * Same, but only for the days that have no service at all. Looks at the
 * database first, and again afterwards: if someone else created the same day
 * meanwhile, the one that came later is removed.
 */
export async function criarCultosEmFalta(novos: NovosCultos): Promise<{ criados: number; semEquipa: boolean }> {
    const dias = [...novos.datas].sort();
    if (!dias.length) return { criados: 0, semEquipa: false };
    const existentes = async () => {
        const { data, error } = await supabase.from('dbEventos').select('id, data')
            .eq('igreja_id', novos.igrejaId).gte('data', dias[0]).lte('data', dias[dias.length - 1]);
        if (error) throw error;
        return data as Pick<Evento, 'id' | 'data'>[];
    };

    const ocupados = new Set((await existentes()).map(e => e.data.slice(0, 10)));
    const { eventos, semEquipa } = await criarCultos({ ...novos, datas: dias.filter(d => !ocupados.has(d)) });
    if (!eventos.length) return { criados: 0, semEquipa };

    const agora = await existentes();
    const repetidos = eventos.filter(e => agora.some(x => x.id < e.id && x.data.slice(0, 10) === e.data.slice(0, 10)));
    await apagarCultos(repetidos.map(e => e.id));
    return { criados: eventos.length - repetidos.length, semEquipa };
}
