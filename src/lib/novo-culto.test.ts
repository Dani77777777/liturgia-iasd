import { describe, expect, it } from 'vitest';
import { horaHabitual, modeloMaisUsado, proximosSabados } from '@/lib/novo-culto';

const usado = (modelo_id: number | null, hora: string | null = null) => ({ modelo_id, hora, data: '2026-01-03' });

describe('proximosSabados', () => {
    it('counts today when it is a Saturday', () => {
        expect(proximosSabados(new Date(2026, 0, 1), 2)).toEqual(['2026-01-03', '2026-01-10']);
        expect(proximosSabados(new Date(2026, 0, 3), 1)).toEqual(['2026-01-03']);
        expect(proximosSabados(new Date(2026, 0, 4), 1)).toEqual(['2026-01-10']);
    });
});

describe('modeloMaisUsado', () => {
    const modelos = [{ id: 1 }, { id: 2 }, { id: 3 }];
    it('picks the one with most services, then the latest', () => {
        expect(modeloMaisUsado(modelos, [usado(1), usado(2), usado(2)])?.id).toBe(2);
        expect(modeloMaisUsado(modelos, [usado(3), usado(2)])?.id).toBe(3);
        expect(modeloMaisUsado(modelos, [])?.id).toBe(1);
        expect(modeloMaisUsado([], [usado(1)])).toBeNull();
    });
});

describe('horaHabitual', () => {
    it('is the latest time used with that model', () => {
        expect(horaHabitual(1, [usado(1), usado(2, '19:00:00'), usado(1, '10:30:00'), usado(1, '10:00:00')])).toBe('10:30');
        expect(horaHabitual(3, [usado(1, '10:00:00')])).toBe('');
    });
});
