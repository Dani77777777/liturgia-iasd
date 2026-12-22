import { EscalaItem, EventoCargo, Evento } from '@/types/database';
import { horaCurta, horaNoDia, parseDataEvento } from '@/lib/datas';

/** Who actually does the item/role: substitute > member > external name. */
export function nomeResponsavel(item: Pick<EscalaItem | EventoCargo, 'substituto' | 'membro' | 'pessoa_nome' | 'substituto_id'>): string | null {
    if (item.substituto_id && item.substituto?.nome) return item.substituto.nome;
    return item.membro?.nome || item.pessoa_nome || null;
}

/** The originally assigned person (before any substitution). */
export function nomeOriginal(item: Pick<EscalaItem | EventoCargo, 'membro' | 'pessoa_nome'>): string | null {
    return item.membro?.nome || item.pessoa_nome || null;
}

/** Someone is assigned to this place. */
export const cargoPreenchido = (c: Pick<EventoCargo, 'pessoa_id' | 'pessoa_nome'>) => !!(c.pessoa_id || c.pessoa_nome);

/** Everyone who does this role in a service (one row of dbEventoCargos per person). */
export function nomesDaFuncao(cargos: EventoCargo[], funcaoId: number): string[] {
    return cargos.filter(c => c.funcao_id === funcaoId).map(nomeResponsavel).filter((n): n is string => !!n);
}

/** The team of a service with one entry per role, in the order the roles first appear. */
export function equipaPorFuncao(cargos: EventoCargo[]): { id: number; nome: string; nomes: string[] }[] {
    return [...new Set(cargos.map(c => c.funcao_id))].map(id => ({
        id,
        nome: cargos.find(c => c.funcao_id === id)?.funcao?.nome ?? 'Função',
        nomes: nomesDaFuncao(cargos, id),
    }));
}

/** Same team with the people of each role together, roles in the order they first appear. */
export function juntosPorFuncao(cargos: EventoCargo[]): EventoCargo[] {
    return equipaPorFuncao(cargos).flatMap(f => cargos.filter(c => c.funcao_id === f.id));
}

export const isSeccao = (item: Pick<EscalaItem, 'tipo'>) => item.tipo === 'seccao';

export function indiceAtual(escala: EscalaItem[]): number {
    return escala.findIndex(i => i.status === 'atual');
}

/** Index of the next non-section item after `desde` (-1 = from the start). */
export function indiceSeguinte(escala: EscalaItem[], desde = indiceAtual(escala)): number {
    for (let i = desde + 1; i < escala.length; i++) {
        if (!isSeccao(escala[i])) return i;
    }
    return -1;
}

/** Index of the previous non-section item, or -1 when there is none. */
export function indiceAnterior(escala: EscalaItem[], desde = indiceAtual(escala)): number {
    for (let i = desde - 1; i >= 0; i--) {
        if (!isSeccao(escala[i])) return i;
    }
    return -1;
}

/** When the item should end, or null if it has no timing. */
export function fimDoItem(item: EscalaItem, agora = new Date()): Date | null {
    if (item.hora_fim_fixa) return horaNoDia(item.hora_fim_fixa, agora);
    if (item.duracao && item.hora_inicio) {
        return new Date(new Date(item.hora_inicio).getTime() + item.duracao * 60000);
    }
    return null;
}

/** Seconds left for the item (negative once over time), or null. */
export function segundosRestantes(item: EscalaItem | undefined, agora = new Date()): number | null {
    if (!item) return null;
    const fim = fimDoItem(item, agora);
    return fim ? Math.round((fim.getTime() - agora.getTime()) / 1000) : null;
}

export function formatarTempoItem(item: EscalaItem): { inicio: string | null; fim: string | null; duracao: string | null } {
    const inicio = item.hora_inicio ? horaCurta(item.hora_inicio) : null;

    let fim: string | null = null;
    if (item.hora_fim_fixa) {
        fim = item.hora_fim_fixa.slice(0, 5);
    } else if (item.duracao && item.hora_inicio) {
        fim = horaCurta(new Date(new Date(item.hora_inicio).getTime() + item.duracao * 60000));
    }

    return { inicio, fim, duracao: item.duracao ? `${item.duracao} min` : null };
}

export type NivelContagem = 'normal' | 'aviso' | 'critico' | 'excedido';

/** >10 min normal, ≤10 min aviso, ≤1 min crítico, <0 excedido. */
export function nivelContagem(restante: number): NivelContagem {
    if (restante < 0) return 'excedido';
    if (restante <= 60) return 'critico';
    if (restante <= 600) return 'aviso';
    return 'normal';
}

export interface PrevisaoCulto {
    /** Expected end given how the service is actually going. */
    fimPrevisto: Date;
    /** End according to the plan (needs the event start time). */
    fimPlaneado: Date | null;
    /** Minutes behind (+) or ahead (−) of plan. */
    atrasoMin: number | null;
}

const temTempo = (i: EscalaItem) => !!(i.duracao || i.hora_fim_fixa);

/** Walk items from `inicio`, each ending after its duration or at its fixed end (never before the previous one). */
function percorrer(itens: EscalaItem[], inicio: Date, dia: Date): Date {
    let t = inicio;
    for (const item of itens) {
        if (item.hora_fim_fixa) {
            const fixo = horaNoDia(item.hora_fim_fixa, dia);
            t = fixo > t ? fixo : t;
        } else {
            t = new Date(t.getTime() + (item.duracao ?? 0) * 60000);
        }
    }
    return t;
}

/**
 * Estimated end of the whole service. Only returned when every item has a
 * duration or a fixed end — otherwise the estimate would be misleading.
 */
export function previsaoCulto(escala: EscalaItem[], evento: Pick<Evento, 'data' | 'hora'>, agora = new Date()): PrevisaoCulto | null {
    const itens = escala.filter(i => !isSeccao(i));
    if (itens.length === 0 || !itens.every(temTempo)) return null;

    const dia = parseDataEvento(evento.data);
    const fimPlaneado = evento.hora ? percorrer(itens, horaNoDia(evento.hora, dia), dia) : null;

    const atualIdx = itens.findIndex(i => i.status === 'atual');
    let fimPrevisto: Date | null;

    if (atualIdx === -1) {
        // Not running: finished services have no forecast; not-started ones follow the plan.
        if (itens.some(i => i.status === 'concluido')) return null;
        fimPrevisto = fimPlaneado;
    } else {
        const atual = itens[atualIdx];
        const fimAtual = fimDoItem(atual, dia) ?? agora;
        const inicioResto = fimAtual > agora ? fimAtual : agora;
        fimPrevisto = percorrer(itens.slice(atualIdx + 1), inicioResto, dia);
    }

    if (!fimPrevisto) return null;
    const atrasoMin = fimPlaneado ? Math.round((fimPrevisto.getTime() - fimPlaneado.getTime()) / 60000) : null;
    return { fimPrevisto, fimPlaneado, atrasoMin };
}
