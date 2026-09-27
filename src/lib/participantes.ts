import { EscalaItem, EventoCargo, LiturgiaModeloItem, Participante, SlotModelo } from '@/types/database';
import { nomeResponsavel } from '@/lib/escala';
import { supabase } from '@/lib/supabase';
import { faltaMigracao } from '@/lib/acoes';

/** Participants of an item — from the JSON column, or built from the old single-person columns. */
export function participantesDoItem(item: EscalaItem): Participante[] {
    if (Array.isArray(item.participantes)) return item.participantes;
    if (item.pessoa_id || item.pessoa_nome) {
        return [{
            pessoa_id: item.pessoa_id ?? null,
            nome: item.membro?.nome ?? item.pessoa_nome ?? null,
            substituto_id: item.substituto_id ?? null,
            substituto_nome: item.substituto?.nome ?? null,
            motivo_substitucao: item.motivo_substitucao ?? null,
        }];
    }
    return item.tipo === 'responsabilidade' ? [{}] : [];
}

export const slotVazio = (p: Participante) => !p.pessoa_id && !p.nome && !p.funcao_id;

export interface NomeResolvido {
    /** Who actually does it (substitute, role holder, member or external). */
    nome: string | null;
    /** Original person when substituted. */
    original: string | null;
    /** Role name when linked to a role. */
    funcao: string | null;
}

export function resolverParticipante(p: Participante, cargos: EventoCargo[]): NomeResolvido {
    if (p.funcao_id) {
        const cargo = cargos.find(c => c.funcao_id === p.funcao_id);
        return {
            nome: cargo ? nomeResponsavel(cargo) : null,
            original: cargo?.substituto_id ? (cargo.membro?.nome || cargo.pessoa_nome || null) : null,
            funcao: cargo?.funcao?.nome ?? null,
        };
    }
    if (p.substituto_id) return { nome: p.substituto_nome ?? null, original: p.nome ?? null, funcao: null };
    return { nome: p.nome ?? null, original: null, funcao: null };
}

/** Display names of everyone in the item, e.g. ["Erika (canta)", "Rui"]. */
export function nomesDoItem(item: EscalaItem, cargos: EventoCargo[]): string[] {
    return participantesDoItem(item)
        .map(p => {
            const { nome } = resolverParticipante(p, cargos);
            return nome ? (p.papel ? `${nome} (${p.papel})` : nome) : null;
        })
        .filter((n): n is string => !!n);
}

/** Old columns keep holding the first person, so older app versions still work. */
function espelhoLegado(lista: Participante[], cargos: EventoCargo[]) {
    const p = lista.find(x => !slotVazio(x));
    if (!p) return { pessoa_id: null, pessoa_nome: null, substituto_id: null, motivo_substitucao: null };
    if (p.funcao_id) {
        const cargo = cargos.find(c => c.funcao_id === p.funcao_id);
        return { pessoa_id: cargo?.pessoa_id ?? null, pessoa_nome: cargo?.pessoa_id ? null : cargo?.pessoa_nome ?? null, substituto_id: cargo?.substituto_id ?? null, motivo_substitucao: null };
    }
    return {
        pessoa_id: p.pessoa_id ?? null,
        pessoa_nome: p.pessoa_id ? null : p.nome ?? null,
        substituto_id: p.substituto_id ?? null,
        motivo_substitucao: p.motivo_substitucao ?? null,
    };
}

/**
 * Save an item's participants. Before the 2026-09-28 migration only a single
 * plain person can be stored (old columns); returns an error message otherwise.
 */
export async function guardarParticipantes(itemId: number, lista: Participante[], cargos: EventoCargo[]): Promise<string | null> {
    const espelho = espelhoLegado(lista, cargos);
    const { error } = await supabase.from('dbEscalas').update({ participantes: lista, ...espelho }).eq('id', itemId);
    if (!error) return null;
    if (!faltaMigracao(error)) return 'Não foi possível guardar.';

    const preenchidos = lista.filter(p => !slotVazio(p));
    if (preenchidos.length > 1 || preenchidos.some(p => p.funcao_id)) {
        return 'Para várias pessoas por item ou ligar a uma função é preciso executar a migração 20260928_participantes.sql.';
    }
    const { error: e2 } = await supabase.from('dbEscalas').update(espelho).eq('id', itemId);
    return e2 ? 'Não foi possível guardar.' : null;
}

// --- Models ---

/** Expected participants of a model item (old models: one slot for "responsabilidade"). */
export function slotsDoModelo(item: LiturgiaModeloItem): SlotModelo[] {
    return item.participantes ?? (item.tipo === 'responsabilidade' ? [{}] : []);
}

export function participantesDeSlots(slots: SlotModelo[]): Participante[] {
    return slots.map(s => ({ funcao_id: s.funcao_id ?? null, papel: s.papel ?? null }));
}

// --- What is still missing ---

export interface Pendencia {
    texto: string;
    itemId?: number;
}

/** Roles without a person, empty participant slots and hymns not chosen yet. */
export function pendencias(escala: EscalaItem[], cargos: EventoCargo[]): Pendencia[] {
    const lista: Pendencia[] = [];
    for (const c of cargos) {
        if (!c.pessoa_id && !c.pessoa_nome) lista.push({ texto: `${c.funcao?.nome ?? 'Função'}: por definir` });
    }
    for (const item of escala) {
        if (item.tipo === 'seccao') continue;
        const vazios = participantesDoItem(item).filter(slotVazio).length;
        if (vazios) lista.push({ texto: `${item.titulo}: ${vazios > 1 ? `${vazios} pessoas` : 'pessoa'} por definir`, itemId: item.id });
        if (item.tipo === 'musica' && !item.musica) lista.push({ texto: `${item.titulo}: música por definir`, itemId: item.id });
    }
    return lista;
}
