/**
 * What the pages already read, while the site is open: going back to one shows
 * it at once and reads it again behind. Only in memory, and only for the person
 * who is signed in.
 */
const guardado = new Map<string, unknown>();
let dono: string | null = null;

/** Someone else (or nobody) is signed in: forget what the person before was seeing. */
export function mudarDono(userId: string | null) {
    if (userId === dono) return;
    guardado.clear();
    dono = userId;
}

export const lembrar = (chave: string, valor: unknown) => { guardado.set(chave, valor); };
export const lembrado = <T>(chave: string) => (guardado.get(chave) as T | undefined) ?? null;
