import { supabase } from '@/lib/supabase';
import { Desfazer } from '@/lib/marcar';
import { guardarParticipantes, participantesDoItem, slotVazio } from '@/lib/participantes';
import { EscalaItem, EventoCargo, Participante } from '@/types/database';

/** A place added while editing: it only stays if someone is chosen for it. */
export type Rascunho = Participante & { novo?: boolean };

/** What can be changed in a moment. */
export interface Momento {
    titulo: string;
    tipo: EscalaItem['tipo'];
    musica: string | null;
    observacoes: string | null;
    duracao: number | null;
    hora_fim_fixa: string | null;
    participantes: Rascunho[];
}

export const momentoDe = (item: EscalaItem): Momento => ({
    titulo: item.titulo,
    tipo: item.tipo,
    musica: item.musica || null,
    observacoes: item.observacoes || null,
    duracao: item.duracao ?? null,
    hora_fim_fixa: item.hora_fim_fixa?.slice(0, 5) ?? null,
    participantes: participantesDoItem(item),
});

/** Ready to save: no spaces at the ends and no places added and left empty. */
export function limparMomento(m: Momento): Momento {
    return {
        ...m,
        titulo: m.titulo.trim(),
        musica: m.musica?.trim() || null,
        observacoes: m.observacoes?.trim() || null,
        participantes: m.participantes
            .filter(p => !p.novo || !slotVazio(p))
            .map(p => {
                const participante: Rascunho = { ...p, papel: p.papel?.trim() || null };
                delete participante.novo;
                return participante;
            }),
    };
}

const semNulos = (lista: Participante[]) => JSON.stringify(lista.map(p => Object.entries(p).filter(([, v]) => v != null).sort()));

/** Only what is different, so two people changing different things of the same moment don't undo each other. */
export function diferencas(antes: Momento, depois: Momento): Partial<Momento> {
    const campos = ['titulo', 'tipo', 'musica', 'observacoes', 'duracao', 'hora_fim_fixa'] as const;
    const dif: Partial<Momento> = Object.fromEntries(campos.filter(c => antes[c] !== depois[c]).map(c => [c, depois[c]]));
    if (semNulos(antes.participantes) !== semNulos(depois.participantes)) dif.participantes = depois.participantes;
    return dif;
}

async function gravar(id: number, { participantes, ...campos }: Partial<Momento>, cargos: EventoCargo[]) {
    if (Object.keys(campos).length) {
        const { data, error } = await supabase.from('dbEscalas').update(campos).eq('id', id).select('id');
        if (error) throw error;
        if (!data.length) throw { code: '42501', message: 'Nothing changed: no permission, or the row is gone.' };
    }
    if (participantes) {
        const erro = await guardarParticipantes(id, participantes, cargos);
        if (erro) throw new Error(erro);
    }
}

/** Saves what changed. Null when there was nothing to save. */
export async function guardarMomento(id: number, antes: Momento, depois: Momento, cargos: EventoCargo[]): Promise<Desfazer | null> {
    const novo = limparMomento(depois);
    const dif = diferencas(antes, novo);
    if (!Object.keys(dif).length) return null;
    await gravar(id, dif, cargos);
    return () => gravar(id, diferencas(novo, antes), cargos);
}
