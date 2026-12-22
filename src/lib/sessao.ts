/** Hour the "day" turns: late enough for a service that goes past midnight. */
const HORA_DE_VIRAR = 4;

/** The day (local time) a moment belongs to, e.g. "2026-12-26". */
export function diaDaSessao(momento: number): string {
    const d = new Date(momento);
    d.setHours(d.getHours() - HORA_DE_VIRAR);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Signing in lasts for the day. Without a known date it has to be done again. */
export function sessaoDeHoje(entrada: string | null, agora = Date.now()): boolean {
    const quando = Number(entrada);
    return !!entrada && Number.isFinite(quando) && diaDaSessao(quando) === diaDaSessao(agora);
}

/**
 * Where the session is kept, noting when the person signed in (`chave`-entrada).
 * A renewed token is not a new sign-in, so the date is only noted when there
 * was no session yet.
 */
export function armazemDaSessao(base: Storage, chave: string) {
    const chaveEntrada = `${chave}-entrada`;
    return {
        getItem: (k: string) => base.getItem(k),
        setItem: (k: string, v: string) => {
            if (k === chave && base.getItem(chave) === null) base.setItem(chaveEntrada, String(Date.now()));
            base.setItem(k, v);
        },
        removeItem: (k: string) => {
            base.removeItem(k);
            if (k === chave) base.removeItem(chaveEntrada);
        },
        /** A session is saved but it is from another day. */
        passouODia: () => base.getItem(chave) !== null && !sessaoDeHoje(base.getItem(chaveEntrada)),
    };
}
