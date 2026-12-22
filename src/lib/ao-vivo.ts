import { EscalaItem, EventoCargo, Participante } from '@/types/database';
import { cargoPreenchido, indiceAnterior, indiceAtual, indiceSeguinte, isSeccao, nomeOriginal, nomeResponsavel } from '@/lib/escala';
import { participantesDoItem } from '@/lib/participantes';

export type Estado = 'vazio' | 'por-comecar' | 'a-decorrer' | 'parado' | 'terminado';

export interface Situacao {
    estado: Estado;
    atual: EscalaItem | null;
    /** What the main button goes to. */
    seguinte: EscalaItem | null;
    /** The one before, in the order of the programme. */
    anterior: EscalaItem | null;
    /** "Momento 2 de 7", without counting sections. */
    numero: number;
    total: number;
}

/** The last moment that was on: the one that started latest. */
function ultimoFeito(escala: EscalaItem[]): number {
    let ultimo = -1;
    escala.forEach((item, i) => {
        if (item.status !== 'concluido' || isSeccao(item)) return;
        if (ultimo === -1 || (item.hora_inicio ?? '') >= (escala[ultimo].hora_inicio ?? '')) ultimo = i;
    });
    return ultimo;
}

/** Where the service is. */
export function situacao(escala: EscalaItem[]): Situacao {
    const momentos = escala.filter(i => !isSeccao(i));
    const i = indiceAtual(escala);
    const ultimo = i === -1 ? ultimoFeito(escala) : i;
    const seguinte = escala[indiceSeguinte(escala, ultimo)] ?? null;
    const base = { seguinte, total: momentos.length };

    if (i !== -1) return { ...base, estado: 'a-decorrer', atual: escala[i], anterior: escala[indiceAnterior(escala, i)] ?? null, numero: momentos.indexOf(escala[i]) + 1 };
    if (ultimo === -1) return { ...base, estado: momentos.length ? 'por-comecar' : 'vazio', atual: null, anterior: null, numero: 0 };
    return { ...base, estado: seguinte ? 'parado' : 'terminado', atual: null, anterior: escala[ultimo], numero: momentos.indexOf(escala[ultimo]) + 1 };
}

/** "Feito" in the list. After going back, the ones ahead are still to be done. */
export function jaFeito(escala: EscalaItem[], item: EscalaItem): boolean {
    const i = indiceAtual(escala);
    return item.status === 'concluido' && (i === -1 || escala.indexOf(item) < i);
}

/** A change of moment made on this screen (null = none on). */
export interface Passo { de: number | null; para: number | null }

/**
 * Where "Enganei-me, voltar atrás" goes: to the moment it was on before the
 * last change made here (also after a jump in the list), else to the one
 * before in the programme. `limpar` = that moment never started. Null when
 * there is nothing to go back to.
 */
export function destinoDeVoltar(escala: EscalaItem[], ultimoPasso?: Passo): { ir: number } | { limpar: number } | null {
    const { estado, atual, anterior } = situacao(escala);
    if (ultimoPasso && ultimoPasso.para === (atual?.id ?? null)) {
        if (ultimoPasso.de !== null && escala.some(i => i.id === ultimoPasso.de)) return { ir: ultimoPasso.de };
        if (atual) return { limpar: atual.id };
    }
    if (estado === 'a-decorrer') return anterior ? { ir: anterior.id } : { limpar: atual!.id };
    return anterior ? { ir: anterior.id } : null;
}

/** Someone who can be replaced during the service. */
export type Lugar = {
    chave: string;
    /** Who does it now. */
    nome: string;
    /** Who was chosen first, when there is already a substitute. */
    original: string | null;
    motivo: string | null;
    /** What they do: the role, or the moment. */
    onde: string;
    /** Takes part in the moment that is on. */
    agora: boolean;
} & ({ cargo: EventoCargo } | { item: EscalaItem; indice: number });

/** Everyone in the service: first the moment that is on, then in the order of the programme and the team. */
export function lugaresDoCulto(escala: EscalaItem[], cargos: EventoCargo[]): Lugar[] {
    const atual = escala[indiceAtual(escala)];
    const funcoesDeAgora = new Set(atual ? participantesDoItem(atual).map(p => p.funcao_id).filter(Boolean) : []);

    const dosMomentos = escala.filter(i => !isSeccao(i)).flatMap(item => participantesDoItem(item).flatMap((p: Participante, indice): Lugar[] => {
        const nome = p.substituto_id ? p.substituto_nome : p.nome;
        if (p.funcao_id || !nome) return [];
        return [{
            chave: `item-${item.id}-${indice}`, item, indice, nome,
            original: p.substituto_id ? p.nome ?? null : null,
            motivo: p.substituto_id ? p.motivo_substitucao ?? null : null,
            onde: p.papel ? `${item.titulo}, ${p.papel}` : item.titulo,
            agora: item.id === atual?.id,
        }];
    }));
    const daEquipa = cargos.filter(cargoPreenchido).map((cargo): Lugar => ({
        chave: `cargo-${cargo.id}`, cargo,
        nome: nomeResponsavel(cargo) ?? '',
        original: cargo.substituto_id ? nomeOriginal(cargo) : null,
        motivo: cargo.substituto_id ? cargo.motivo_substitucao ?? null : null,
        onde: cargo.funcao?.nome ?? 'Função',
        agora: funcoesDeAgora.has(cargo.funcao_id),
    }));
    const todos = [...dosMomentos, ...daEquipa];
    return [...todos.filter(l => l.agora), ...todos.filter(l => !l.agora)];
}
