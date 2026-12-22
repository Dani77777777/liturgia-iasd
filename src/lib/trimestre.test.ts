import { describe, expect, it } from 'vitest';
import { limitesDoTrimestre, mudarTrimestre, nomeTrimestre, sabadosDoTrimestre, trimestreInicial, trimestreValido } from '@/lib/trimestre';

describe('trimestre', () => {
    it('lists every Saturday', () => {
        const s = sabadosDoTrimestre('2027-1');
        expect(s).toHaveLength(13);
        expect([s[0], s[1], s[12]]).toEqual(['2027-01-02', '2027-01-09', '2027-03-27']);
        expect(sabadosDoTrimestre('2026-4').at(-1)).toBe('2026-12-26');
    });
    it('includes a Saturday on the first or last day', () => {
        expect(sabadosDoTrimestre('2028-1')[0]).toBe('2028-01-01');
        expect(sabadosDoTrimestre('2028-3')[0]).toBe('2028-07-01');
        expect(sabadosDoTrimestre('2028-3').at(-1)).toBe('2028-09-30');
    });
    it('crosses the year', () => {
        expect(mudarTrimestre('2026-4', 1)).toBe('2027-1');
        expect(mudarTrimestre('2027-1', -1)).toBe('2026-4');
        expect(trimestreInicial(new Date(2026, 11, 22))).toBe('2027-1');
        expect(trimestreInicial(new Date(2026, 11, 17))).toBe('2026-4');
    });
    it('knows its limits, name and format', () => {
        expect(limitesDoTrimestre('2028-1')).toEqual({ desde: '2028-01-01', ate: '2028-03-31' });
        expect(nomeTrimestre('2027-1')).toBe('1.º trimestre de 2027');
        expect(['2027-1', '2027-5', '2027-01', 'x'].map(trimestreValido)).toEqual([true, false, false, false]);
    });
});
