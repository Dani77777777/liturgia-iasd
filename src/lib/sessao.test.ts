import { afterEach, describe, expect, it, vi } from 'vitest';
import { armazemDaSessao, sessaoDeHoje } from './sessao';

const em = (dia: number, hora: number, minuto = 0) => new Date(2026, 11, dia, hora, minuto).getTime();

function memoria(): Storage {
    const m = new Map<string, string>();
    return {
        get length() { return m.size; },
        clear: () => m.clear(),
        key: (i) => [...m.keys()][i] ?? null,
        getItem: (k) => m.get(k) ?? null,
        setItem: (k, v) => { m.set(k, v); },
        removeItem: (k) => { m.delete(k); },
    };
}

describe('sessaoDeHoje', () => {
    it('dura o dia todo', () => {
        expect(sessaoDeHoje(String(em(26, 8)), em(26, 23, 59))).toBe(true);
    });
    it('não corta um culto que passa da meia-noite', () => {
        expect(sessaoDeHoje(String(em(31, 21)), new Date(2027, 0, 1, 0, 30).getTime())).toBe(true);
    });
    it('acaba no dia seguinte, mesmo com menos de 24 horas', () => {
        expect(sessaoDeHoje(String(em(26, 22)), em(27, 8))).toBe(false);
    });
    it('acaba uma semana depois à mesma hora', () => {
        expect(sessaoDeHoje(String(em(19, 9)), em(26, 9))).toBe(false);
    });
    it('sem data de entrada, é preciso entrar', () => {
        expect(sessaoDeHoje(null)).toBe(false);
        expect(sessaoDeHoje('')).toBe(false);
        expect(sessaoDeHoje('abc')).toBe(false);
    });
});

describe('armazemDaSessao', () => {
    afterEach(() => { vi.useRealTimers(); });

    it('renovar a sessão não conta como entrar outra vez', () => {
        vi.useFakeTimers();
        const a = armazemDaSessao(memoria(), 's');
        vi.setSystemTime(em(26, 9));
        a.setItem('s', 'primeira');
        expect(a.passouODia()).toBe(false);
        vi.setSystemTime(em(27, 9));
        a.setItem('s', 'renovada');
        expect(a.passouODia()).toBe(true);
    });

    it('sair e voltar a entrar começa um dia novo', () => {
        vi.useFakeTimers();
        const base = memoria();
        const a = armazemDaSessao(base, 's');
        vi.setSystemTime(em(26, 9));
        a.setItem('s', 'x');
        a.removeItem('s');
        expect(base.length).toBe(0);
        expect(a.passouODia()).toBe(false);
        vi.setSystemTime(em(27, 9));
        a.setItem('s', 'y');
        expect(a.passouODia()).toBe(false);
    });
});
