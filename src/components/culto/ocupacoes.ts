import { EventoCargo } from '@/types/database';

/** What each member does in the team of a service. `menos` leaves one role out. */
export function ocupacoes(cargos: EventoCargo[], menos?: number): Map<number, string[]> {
  const mapa = new Map<number, string[]>();
  for (const c of cargos) {
    const id = c.substituto_id ?? c.pessoa_id;
    if (id && c.funcao && c.funcao_id !== menos) mapa.set(id, [...(mapa.get(id) ?? []), c.funcao.nome]);
  }
  return mapa;
}
