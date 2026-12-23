import { Evento, EventoCargo, Funcao } from '@/types/database';
import { parseDataEvento } from '@/lib/datas';
import { cargoPreenchido, nomeResponsavel } from '@/lib/escala';
import type { Pessoa } from '@/lib/marcar';

/** A service with its team, without the order of service. */
export interface CultoEquipa {
    evento: Evento;
    cargos: EventoCargo[];
}

export const diaDoCulto = (c: CultoEquipa) => c.evento.data.slice(0, 10);

export function ordenarFuncoes<T extends Pick<Funcao, 'nome' | 'ordem'>>(funcoes: T[]): T[] {
    return [...funcoes].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.nome.localeCompare(b.nome, 'pt'));
}

/** The roles of the general schedule, in column order. */
export const funcoesDaEscala = (funcoes: Funcao[]) => ordenarFuncoes(funcoes.filter(f => f.na_escala));

/** Who actually does it: 'm:<id>' for members (the substitute, if any), 'e:<name>' for others. */
export function chavePessoa(c: EventoCargo): string | null {
    const id = c.substituto_id ?? c.pessoa_id;
    if (id) return `m:${id}`;
    const nome = c.pessoa_nome?.trim();
    return nome ? `e:${nome}` : null;
}

/**
 * The service of a Saturday that needs every role of the schedule. When there
 * are more on the same day (e.g. an afternoon programme), it is the one whose
 * team has more of those roles, or else the earliest.
 */
export function cultoPrincipal(doDia: CultoEquipa[], funcoes: Funcao[]): CultoEquipa | undefined {
    const quantas = (c: CultoEquipa) => funcoes.filter(f => c.cargos.some(x => x.funcao_id === f.id)).length;
    return [...doDia].sort((a, b) =>
        quantas(b) - quantas(a)
        || (a.evento.hora ?? '99').localeCompare(b.evento.hora ?? '99')
        || a.evento.id - b.evento.id)[0];
}

/** Roles a service asks for: all on the main service of a Saturday; on the others, only those already in its team. */
export function funcoesPedidas(culto: CultoEquipa, cultos: CultoEquipa[], funcoes: Funcao[]): Funcao[] {
    const dia = diaDoCulto(culto);
    if (parseDataEvento(dia).getDay() === 6) {
        const principal = cultoPrincipal(cultos.filter(c => diaDoCulto(c) === dia), funcoes);
        if (principal?.evento.id === culto.evento.id) return funcoes;
    }
    return funcoes.filter(f => culto.cargos.some(c => c.funcao_id === f.id));
}

/** How many people a role still needs in this service. */
export function quantosFaltam(culto: CultoEquipa, funcao: Funcao): number {
    const marcados = culto.cargos.filter(c => c.funcao_id === funcao.id && cargoPreenchido(c)).length;
    return Math.max(0, (funcao.minimo ?? 1) - marcados);
}

export function faltasDoCulto(culto: CultoEquipa, cultos: CultoEquipa[], funcoes: Funcao[]): { funcao: Funcao; faltam: number }[] {
    return funcoesPedidas(culto, cultos, funcoes)
        .map(funcao => ({ funcao, faltam: quantosFaltam(culto, funcao) }))
        .filter(x => x.faltam > 0);
}

/** The church said that the same person can do both on the same day. It counts whichever of them says it. */
export const combinam = (a: Funcao, b: Funcao) =>
    a.id !== b.id && !!(a.combina_com?.includes(b.id) || b.combina_com?.includes(a.id));

/** Everyone with a role on that day, and which. */
function funcoesPorPessoa(doDia: CultoEquipa[], funcoes: Funcao[]) {
    const pessoas = new Map<string, { nome: string; pessoa: Pessoa; funcoes: Funcao[] }>();
    for (const c of doDia) for (const f of funcoes) for (const cargo of c.cargos) {
        const chave = cargo.funcao_id === f.id ? chavePessoa(cargo) : null;
        if (!chave) continue;
        const nome = nomeResponsavel(cargo) ?? '';
        const id = cargo.substituto_id ?? cargo.pessoa_id;
        const p = pessoas.get(chave) ?? { nome, pessoa: id ? { id } : { nome }, funcoes: [] };
        pessoas.set(chave, { ...p, funcoes: [...p.funcoes, f] });
    }
    return pessoas;
}

export interface Sugestao {
    chave: string;
    pessoa: Pessoa;
    nome: string;
    /** What they already do that day. */
    funcoes: string[];
}

/** Who can also take this role: everything they already do that day can go with it. */
export function sugestoesPara(funcao: Funcao, doDia: CultoEquipa[], funcoes: Funcao[]): Sugestao[] {
    return [...funcoesPorPessoa(doDia, funcoes)]
        .filter(([, p]) => p.funcoes.every(f => combinam(f, funcao)) && ('id' in p.pessoa || funcao.permite_externo))
        .map(([chave, p]) => ({ chave, pessoa: p.pessoa, nome: p.nome, funcoes: p.funcoes.map(f => f.nome) }));
}

/** People with more than one role of the schedule on the same day, unless those roles can go together. */
export function pessoasRepetidas(doDia: CultoEquipa[], funcoes: Funcao[]): { nome: string; funcoes: string[] }[] {
    return [...funcoesPorPessoa(doDia, funcoes).values()]
        .filter(p => p.funcoes.some((a, i) => p.funcoes.slice(i + 1).some(b => !combinam(a, b))))
        .map(p => ({ nome: p.nome, funcoes: p.funcoes.map(f => f.nome) }));
}
