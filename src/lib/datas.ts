import { format, type Locale } from 'date-fns';
import { pt } from 'date-fns/locale';

/** Portuguese, but with weeks running Sunday → Saturday so the Sabbath closes the week. */
export const LOCALE: Locale = { ...pt, options: { ...pt.options, weekStartsOn: 0 } };

/**
 * dbEventos.data is stored as a timestamptz at 00:00 UTC. Parsing it with
 * `new Date()` shifts the day in timezones west of UTC, so we only read the
 * calendar part and build a local date.
 */
export function parseDataEvento(data: string): Date {
    const [y, m, d] = data.slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d);
}

/** Local date → the 'yyyy-MM-dd' string we store in dbEventos.data. */
export function dataParaBD(date: Date): string {
    return format(date, 'yyyy-MM-dd');
}

export function formatarDataEvento(data: string, padrao = "EEEE, d 'de' MMMM"): string {
    return format(parseDataEvento(data), padrao, { locale: LOCALE });
}

/** ISO timestamp → "HH:MM" in local time. */
export function horaCurta(date: Date | string): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
}

/** "HH:MM" or "HH:MM:SS" on a given day → Date. */
export function horaNoDia(hora: string, dia: Date): Date {
    const [h, m] = hora.split(':').map(Number);
    const d = new Date(dia);
    d.setHours(h, m, 0, 0);
    return d;
}

/** Seconds → "MM:SS", with a leading "+" once time has run out. */
export function formatarContagem(segundos: number): string {
    const abs = Math.abs(segundos);
    const m = Math.floor(abs / 60).toString().padStart(2, '0');
    const s = (abs % 60).toString().padStart(2, '0');
    return segundos < 0 ? `+${m}:${s}` : `${m}:${s}`;
}
