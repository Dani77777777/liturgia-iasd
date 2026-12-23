/**
 * The pastor is a member like the others, but changes almost every year. Who
 * it is comes from the name itself ("Pr. Rui Exemplo"), as it is shown in the
 * schedules; a church can have more than one.
 */
const TITULO = /^(pr|pra|pastor|pastora)(\.\s*|\s+)(?=\S)/i;

export const ePastor = (nome: string) => TITULO.test(nome.trim());

export const semTitulo = (nome: string) => nome.trim().replace(TITULO, '');

/** The name to save: keeps the title that was typed, or adds "Pr.". */
export const nomeDePastor = (nome: string) => (ePastor(nome) ? nome.trim() : `Pr. ${nome.trim()}`);
