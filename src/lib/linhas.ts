import { EscalaItem, EventoCargo, Funcao } from '@/types/database';
import { CultoEquipa, funcoesDaEscala, funcoesPedidas, ordenarFuncoes } from '@/lib/escala-geral';
import { nomesDaFuncao } from '@/lib/escala';
import { lugaresEmFalta, nomesDoItem, participantesDoItem, slotVazio } from '@/lib/participantes';
import { Permissoes } from '@/lib/acessos';

export type Pergunta = 'quem' | 'hino';

/** One line of the service page: a role of the team or a moment of the programme. */
export interface Linha {
    chave: string;
    tipo: 'funcao' | 'momento';
    /** dbFuncoes.id or dbEscalas.id. */
    id: number;
    titulo: string;
    /** What matters most: the hymn, or who does it. */
    valor: string | null;
    /** The other one, when there is any. */
    extra: string | null;
    faltas: Pergunta[];
    /** What is missing, in words. Null when nothing is. */
    aviso: string | null;
}

export interface Grupo {
    chave: string;
    titulo: string;
    linhas: Linha[];
}

/** "35 - Ele É Exaltado" → "35, Ele É Exaltado". */
export const mostrarHino = (musica: string) => musica.replace(/^(\d+) - /, '$1, ');

function linhaDaFuncao(funcao: Pick<Funcao, 'id' | 'nome' | 'na_escala' | 'minimo'>, cargos: EventoCargo[]): Linha {
    const nomes = nomesDaFuncao(cargos, funcao.id);
    const faltam = lugaresEmFalta(funcao, cargos.filter(c => c.funcao_id === funcao.id));
    return {
        chave: `funcao-${funcao.id}`,
        tipo: 'funcao',
        id: funcao.id,
        titulo: funcao.nome,
        valor: nomes.join(', ') || null,
        extra: null,
        faltas: faltam ? ['quem'] : [],
        aviso: !faltam ? null
            : nomes.length ? (faltam === 1 ? 'Falta mais 1 pessoa' : `Faltam mais ${faltam} pessoas`)
                : faltam === 1 ? 'Falta escolher' : `Falta escolher ${faltam} pessoas`,
    };
}

function linhaDoMomento(item: EscalaItem, cargos: EventoCargo[]): Linha {
    const participantes = participantesDoItem(item);
    const vazios = participantes.filter(slotVazio).length;
    const hino = item.musica ? mostrarHino(item.musica) : null;

    // Linked to a role nobody has yet: it is missing there, and counts only once.
    const semNinguem = participantes
        .filter(p => p.funcao_id && !nomesDaFuncao(cargos, p.funcao_id).length)
        .map(p => cargos.find(c => c.funcao_id === p.funcao_id)?.funcao?.nome)
        .filter(Boolean)
        .map(nome => `Quem ficar em ${nome}`);
    const nomes = [...nomesDoItem(item, cargos), ...semNinguem].join(', ') || null;

    const faltas: Pergunta[] = [];
    if (item.tipo === 'musica' && !hino) faltas.push('hino');
    if (vazios) faltas.push('quem');

    const quem = vazios < participantes.length
        ? (vazios === 1 ? 'Falta mais 1 pessoa' : `Faltam mais ${vazios} pessoas`)
        : 'Falta escolher quem';
    const aviso = !faltas.length ? null
        : faltas.length === 2 ? 'Falta escolher o hino e quem'
            : faltas[0] === 'hino' ? 'Falta escolher o hino' : quem;

    const [valor, extra] = item.tipo === 'musica' ? [hino, nomes] : [nomes ?? hino, nomes ? hino : null];
    return { chave: `momento-${item.id}`, tipo: 'momento', id: item.id, titulo: item.titulo, valor, extra, faltas, aviso };
}

/** The whole service: "Quem ajuda" first, then the moments under each section. `pedidas` are roles needed even without a place yet. */
export function gruposDoCulto(escala: EscalaItem[], cargos: EventoCargo[], pedidas: Funcao[] = []): Grupo[] {
    const funcoes = new Map<number, Funcao>(pedidas.map(f => [f.id, f]));
    for (const c of cargos) if (c.funcao) funcoes.set(c.funcao_id, c.funcao);

    const equipa: Grupo = {
        chave: 'equipa',
        titulo: 'Quem ajuda',
        linhas: ordenarFuncoes([...funcoes.values()]).map(f => linhaDaFuncao(f, cargos)),
    };
    const programa: Grupo[] = [];
    for (const item of escala) {
        if (item.tipo === 'seccao') programa.push({ chave: `seccao-${item.id}`, titulo: item.titulo, linhas: [] });
        else {
            if (!programa.length) programa.push({ chave: 'programa', titulo: 'Programa', linhas: [] });
            programa[programa.length - 1].linhas.push(linhaDoMomento(item, cargos));
        }
    }
    return [equipa, ...programa].filter(g => g.linhas.length > 0);
}

/** Can this person change the line? */
export const podeMudar = (linha: Linha, p: Permissoes) => (linha.tipo === 'funcao' ? p.marcar(linha.id) : p.editar);

/** What is missing and this person can fill in, in the order of the page. */
export const linhasEmFalta = (grupos: Grupo[], p: Permissoes) =>
    grupos.flatMap(g => g.linhas).filter(l => l.faltas.length > 0 && podeMudar(l, p));

/** What this person still has to fill in, in a service. `cultos` has the others of the same day. */
export const faltasDoCulto = (culto: CultoEquipa & { escala: EscalaItem[] }, cultos: CultoEquipa[], funcoes: Funcao[], p: Permissoes) =>
    linhasEmFalta(gruposDoCulto(culto.escala, culto.cargos, funcoesPedidas(culto, cultos, funcoesDaEscala(funcoes))), p);

/** The next one missing after `chave`; goes back to the top at the end. */
export function proximaFalta(grupos: Grupo[], p: Permissoes, chave: string): Linha | null {
    const todas = grupos.flatMap(g => g.linhas);
    const i = todas.findIndex(l => l.chave === chave);
    const depois = [...todas.slice(i + 1), ...todas.slice(0, Math.max(i, 0))];
    return depois.find(l => l.faltas.length > 0 && podeMudar(l, p)) ?? null;
}

/** "Som e imagem, Boletim e mais 2". */
export function resumoDasFaltas(linhas: Linha[], max = 3): string {
    const nomes = linhas.map(l => l.titulo);
    if (nomes.length > max) return `${nomes.slice(0, max).join(', ')} e mais ${nomes.length - max}`;
    return nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0] ?? '';
}
