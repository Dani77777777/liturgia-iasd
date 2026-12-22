import { addDays } from 'date-fns';
import { dataParaBD } from '@/lib/datas';

/** A quarter is written 'yyyy-t', e.g. '2027-1'. */
export function trimestreDe(dia: Date): string {
    return `${dia.getFullYear()}-${Math.floor(dia.getMonth() / 3) + 1}`;
}

/** The one to open first: two weeks before a quarter ends, people are already working on the next. */
export const trimestreInicial = (hoje = new Date()) => trimestreDe(addDays(hoje, 14));

export const trimestreValido = (t: string) => /^\d{4}-[1-4]$/.test(t);

const partes = (t: string) => t.split('-').map(Number) as [number, number];

export function mudarTrimestre(t: string, quantos: number): string {
    const [ano, n] = partes(t);
    const total = ano * 4 + (n - 1) + quantos;
    return `${Math.floor(total / 4)}-${(total % 4) + 1}`;
}

export function nomeTrimestre(t: string): string {
    const [ano, n] = partes(t);
    return `${n}.º trimestre de ${ano}`;
}

/** First and last day, as stored in the database. */
export function limitesDoTrimestre(t: string): { desde: string; ate: string } {
    const [ano, n] = partes(t);
    return { desde: dataParaBD(new Date(ano, n * 3 - 3, 1)), ate: dataParaBD(new Date(ano, n * 3, 0)) };
}

export function sabadosDoTrimestre(t: string): string[] {
    const [ano, n] = partes(t);
    const fim = new Date(ano, n * 3, 0);
    let dia = new Date(ano, n * 3 - 3, 1);
    dia = addDays(dia, 6 - dia.getDay());
    const sabados: string[] = [];
    for (; dia <= fim; dia = addDays(dia, 7)) sabados.push(dataParaBD(dia));
    return sabados;
}
