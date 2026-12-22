import { addDays } from 'date-fns';
import { dataParaBD } from '@/lib/datas';
import { Evento, LiturgiaModelo } from '@/types/database';

/** The next `quantos` Saturdays ('yyyy-MM-dd'), counting today when it is one. */
export function proximosSabados(hoje: Date, quantos: number): string[] {
    const primeiro = addDays(hoje, (6 - hoje.getDay() + 7) % 7);
    return Array.from({ length: quantos }, (_, i) => dataParaBD(addDays(primeiro, i * 7)));
}

type Passado = Pick<Evento, 'modelo_id' | 'hora' | 'data'>;

/** The model used most often. When two are used the same, the latest one. `eventos` from new to old. */
export function modeloMaisUsado<T extends Pick<LiturgiaModelo, 'id'>>(modelos: T[], eventos: Passado[]): T | null {
    const vezes = (m: T) => eventos.filter(e => e.modelo_id === m.id).length;
    const ultimo = (m: T) => { const i = eventos.findIndex(e => e.modelo_id === m.id); return i === -1 ? Infinity : i; };
    return [...modelos].sort((a, b) => vezes(b) - vezes(a) || ultimo(a) - ultimo(b))[0] ?? null;
}

/** The time ('HH:MM') of the last service made from this model that had one. */
export function horaHabitual(modeloId: number, eventos: Passado[]): string {
    return eventos.find(e => e.modelo_id === modeloId && e.hora)?.hora?.slice(0, 5) ?? '';
}
