import lista from '@/data/hinario.json';

/**
 * Novo Hinário Adventista (CPB, 2022) — numbers and titles only, taken from
 * the official CPB playlists on YouTube. Lives in the code, not in the database.
 */
export const HINARIO = lista as [number, string][];

export const formatarHino = (numero: number, titulo: string) => `${numero} - ${titulo}`;

const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Suggestions for what was typed: "53" → hymns whose number starts with 53;
 * "biblia" → titles containing it (accents and case ignored).
 */
export function procurarHinos(texto: string, max = 8): [number, string][] {
    const t = texto.trim().replace(/^hino\s*/i, '');
    if (!t) return [];
    if (/^\d+$/.test(t)) {
        const exato = HINARIO.filter(([n]) => String(n) === t);
        const comeca = HINARIO.filter(([n]) => String(n).startsWith(t) && String(n) !== t);
        return [...exato, ...comeca].slice(0, max);
    }
    const q = normalizar(t);
    if (q.length < 2) return [];
    const inicio = HINARIO.filter(([, titulo]) => normalizar(titulo).startsWith(q));
    const contem = HINARIO.filter(([, titulo]) => !normalizar(titulo).startsWith(q) && normalizar(titulo).includes(q));
    return [...inicio, ...contem].slice(0, max);
}

/** The hymn a saved or typed text stands for: "35", "hino 35" or "35 - Ele É Exaltado". Null for anything else. */
export function lerHino(texto: string): [number, string] | null {
    const t = texto.trim().replace(/^hino\s*/i, '');
    return HINARIO.find(([n, titulo]) => String(n) === t || formatarHino(n, titulo) === t) ?? null;
}
