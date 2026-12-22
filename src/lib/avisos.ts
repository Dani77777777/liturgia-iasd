import { AvisoAberto, Funcao } from '@/types/database';
import { formatarDataEvento } from '@/lib/datas';
import { nomeResponsavel } from '@/lib/escala';
import { chavePessoa, CultoEquipa, diaDoCulto } from '@/lib/escala-geral';
import { nomeTrimestre } from '@/lib/trimestre';

export interface TextosAviso {
    trimestre: string;
    lembrete: string;
    assinatura: string;
}

export const TEXTOS_INICIAIS: TextosAviso = {
    trimestre: 'Olá, {nome}! 🙏\n\nEstás na escala da igreja para o {trimestre}:\n\n{datas}\n\nSe não puderes em alguma destas datas, avisa-nos com antecedência, por favor.\n\n{assinatura}',
    lembrete: 'Olá, {nome}! 🙏\n\nSó para lembrar que estás na escala de {data}:\n\n{funcoes}\n\nSe tiveres algum imprevisto, diz-nos o quanto antes.\n\n{assinatura}',
    assinatura: 'O ancionato',
};

/** One message: a person with everything they do in the period. */
export interface Aviso {
    chave: string;
    membroId: number | null;
    nome: string;
    dias: { data: string; funcoes: string[] }[];
    /** Roles (dbFuncoes.id) in the period. */
    funcaoIds: number[];
    texto: string;
    assinatura: string;
}

/** "João Silva" → "João"; "Pr. João Silva" → "Pr. João". */
export function primeiroNome(nome: string): string {
    const palavras = nome.trim().split(/\s+/);
    const n = palavras.findIndex(p => !p.endsWith('.'));
    return palavras.slice(0, n === -1 ? undefined : n + 1).join(' ');
}

const preencher = (texto: string, valores: Record<string, string>) =>
    texto.replace(/\{(\w+)\}/g, (tudo, chave) => valores[chave] ?? tudo);

/** ["A", "B", "C"] → "A, B e C". */
const enumerar = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0] ?? '');

/**
 * What the notice was about: dates with service and role ids, never names, so
 * renaming a role doesn't count as a change. E.g. '2027-01-02:12.5,12.7;2027-01-09:13.5'.
 */
function assinaturaDe(marcacoes: { data: string; evento: number; funcao: number }[]): string {
    const dias = new Map<string, Set<string>>();
    for (const m of marcacoes) dias.set(m.data, (dias.get(m.data) ?? new Set()).add(`${m.evento}.${m.funcao}`));
    return [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([d, l]) => `${d}:${[...l].sort().join(',')}`).join(';');
}

/** Did the schedule change since the notice? Days that already passed don't count. */
export function mudouDepois(aviso: Pick<AvisoAberto, 'assinatura'>, atual: string, hoje: string): boolean {
    const daquiEmDiante = (a: string) => a.split(';').filter(d => d.slice(0, 10) >= hoje).join(';');
    return daquiEmDiante(aviso.assinatura) !== daquiEmDiante(atual);
}

interface Pedido {
    cultos: CultoEquipa[];
    /** Roles of the general schedule, in order. */
    funcoes: Funcao[];
    textos: TextosAviso;
    /** 'yyyy-MM-dd' */
    hoje: string;
    /** '2027-1' for the whole quarter or '2027-01-02' for the reminder of a day. */
    periodo: string;
}

/** One message per person in the period, sorted by name. Only today and later. */
export function avisosDoPeriodo({ cultos, funcoes, textos, hoje, periodo }: Pedido): Aviso[] {
    const umDia = periodo.length > 6;
    const contam = cultos.filter(c => diaDoCulto(c) >= hoje && (!umDia || diaDoCulto(c) === periodo));

    const pessoas = new Map<string, { nome: string; marcacoes: { data: string; evento: number; funcao: number }[] }>();
    for (const c of contam) for (const f of funcoes) for (const cargo of c.cargos) {
        const chave = cargo.funcao_id === f.id ? chavePessoa(cargo) : null;
        if (!chave) continue;
        const p = pessoas.get(chave) ?? { nome: (nomeResponsavel(cargo) ?? '').trim(), marcacoes: [] };
        p.marcacoes.push({ data: diaDoCulto(c), evento: c.evento.id, funcao: f.id });
        pessoas.set(chave, p);
    }

    return [...pessoas].map(([chave, { nome, marcacoes }]) => {
        const nomesFuncoes = (data: string) => funcoes
            .filter(f => marcacoes.some(m => m.data === data && m.funcao === f.id))
            .map(f => f.nome_mensagem?.trim() || f.nome);
        const dias = [...new Set(marcacoes.map(m => m.data))].sort().map(data => ({ data, funcoes: nomesFuncoes(data) }));
        return {
            chave,
            membroId: chave.startsWith('m:') ? Number(chave.slice(2)) : null,
            nome,
            dias,
            funcaoIds: [...new Set(marcacoes.map(m => m.funcao))],
            assinatura: assinaturaDe(marcacoes),
            texto: preencher(umDia ? textos.lembrete : textos.trimestre, {
                nome: primeiroNome(nome),
                trimestre: umDia ? '' : nomeTrimestre(periodo),
                datas: dias.map(d => `• ${formatarDataEvento(d.data)}: ${enumerar(d.funcoes)}`).join('\n'),
                data: umDia ? formatarDataEvento(periodo) : '',
                funcoes: [...new Set(dias.flatMap(d => d.funcoes))].map(f => `• ${f}`).join('\n'),
                assinatura: textos.assinatura,
            }),
        };
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
}

/** Digits with country code, or null if it isn't a complete number. Portuguese mobiles don't need the 351. */
export function numeroWhatsApp(telefone: string | null | undefined): string | null {
    let n = (telefone ?? '').replace(/[^\d+]/g, '').replace(/^(\+|00)/, '').replace(/\+/g, '');
    if (/^9\d{8}$/.test(n)) n = `351${n}`;
    return /^[1-9]\d{9,14}$/.test(n) ? n : null;
}

/** Opens WhatsApp with the message written. Without a number, the person picks the contact there. */
export function ligacaoWhatsApp(telefone: string | null | undefined, texto: string): string {
    return `https://wa.me/${numeroWhatsApp(telefone) ?? ''}?text=${encodeURIComponent(texto)}`;
}
