import { EscalaItem, EventoCargo, Funcao, LiturgiaModeloItem, Participante, SlotModelo } from '@/types/database';
import { cargoPreenchido, nomeOriginal, nomeResponsavel } from '@/lib/escala';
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

/**
 * Who each participant of an item stands for. A link to a role gives everyone
 * who has it. When several participants link to the same role (e.g. "canta" and
 * "piano", both Louvor), each takes one person and the last takes the rest.
 */
export function resolverParticipantes(lista: Participante[], cargos: EventoCargo[]): NomeResolvido[][] {
    return lista.map((p, i) => {
        if (!p.funcao_id) {
            return [p.substituto_id
                ? { nome: p.substituto_nome ?? null, original: p.nome ?? null, funcao: null }
                : { nome: p.nome ?? null, original: null, funcao: null }];
        }
        const daFuncao = cargos.filter(c => c.funcao_id === p.funcao_id);
        const funcao = daFuncao[0]?.funcao?.nome ?? null;
        const antes = lista.slice(0, i).filter(x => x.funcao_id === p.funcao_id).length;
        const ultimo = !lista.slice(i + 1).some(x => x.funcao_id === p.funcao_id);
        const pessoas = daFuncao.filter(c => nomeResponsavel(c)).slice(antes, ultimo ? undefined : antes + 1);
        if (pessoas.length === 0) return [{ nome: null, original: null, funcao }];
        return pessoas.map(c => ({ nome: nomeResponsavel(c), original: c.substituto_id ? nomeOriginal(c) : null, funcao }));
    });
}

/** Display names of everyone in the item, e.g. ["Erika (canta)", "Rui"]. */
export function nomesDoItem(item: EscalaItem, cargos: EventoCargo[]): string[] {
    const lista = participantesDoItem(item);
    return resolverParticipantes(lista, cargos).flatMap((pessoas, i) => {
        const { papel } = lista[i];
        return pessoas.filter(r => r.nome).map(r => (papel ? `${r.nome} (${papel})` : r.nome!));
    });
}

/** Old columns keep holding the first person, so older app versions still work. */
function espelhoLegado(lista: Participante[], cargos: EventoCargo[]) {
    const p = lista.find(x => !slotVazio(x));
    if (!p) return { pessoa_id: null, pessoa_nome: null, substituto_id: null, motivo_substitucao: null };
    if (p.funcao_id) {
        const cargo = cargos.find(c => c.funcao_id === p.funcao_id && cargoPreenchido(c));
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

/** How many people a role still needs: empty places, or up to the role's minimum in the general schedule. */
export function lugaresEmFalta(funcao: Pick<Funcao, 'na_escala' | 'minimo'> | null | undefined, lugares: EventoCargo[]): number {
    const preenchidos = lugares.filter(cargoPreenchido).length;
    const minimo = funcao?.na_escala ? funcao.minimo ?? 1 : 0;
    return Math.max(lugares.length - preenchidos, minimo - preenchidos, 0);
}

/** Roles without enough people, empty participant slots and hymns not chosen yet. */
export function pendencias(escala: EscalaItem[], cargos: EventoCargo[]): Pendencia[] {
    const lista: Pendencia[] = [];
    for (const id of new Set(cargos.map(c => c.funcao_id))) {
        const lugares = cargos.filter(c => c.funcao_id === id);
        const funcao = lugares[0].funcao;
        const faltam = lugaresEmFalta(funcao, lugares);
        if (!faltam) continue;
        const ninguem = !lugares.some(cargoPreenchido);
        lista.push({ texto: `${funcao?.nome ?? 'Função'}: ${faltam > 1 ? `faltam ${faltam} pessoas` : ninguem ? 'por definir' : 'falta 1 pessoa'}` });
    }
    for (const item of escala) {
        if (item.tipo === 'seccao') continue;
        const vazios = participantesDoItem(item).filter(slotVazio).length;
        if (vazios) lista.push({ texto: `${item.titulo}: ${vazios > 1 ? `${vazios} pessoas` : 'pessoa'} por definir`, itemId: item.id });
        if (item.tipo === 'musica' && !item.musica) lista.push({ texto: `${item.titulo}: música por definir`, itemId: item.id });
    }
    return lista;
}
