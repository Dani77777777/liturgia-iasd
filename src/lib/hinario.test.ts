import { describe, expect, it } from 'vitest';
import { HINARIO, procurarHinos } from '@/lib/hinario';

describe('hinário', () => {
    it('has all 600 hymns, numbered 1..600', () => {
        expect(HINARIO).toHaveLength(600);
        expect(HINARIO.every(([n], i) => n === i + 1)).toBe(true);
        expect(HINARIO.every(([, t]) => t.trim().length > 0)).toBe(true);
    });

    it('finds by number (exact first)', () => {
        const r = procurarHinos('53');
        expect(r[0]).toEqual([53, 'Que Diz a Bíblia']);
        expect(r.every(([n]) => String(n).startsWith('53'))).toBe(true);
        expect(procurarHinos('hino 427')[0][0]).toBe(427);
    });

    it('finds by title ignoring accents and case', () => {
        expect(procurarHinos('biblia').map(([n]) => n)).toContain(53);
        expect(procurarHinos('VENHAM, CRIAN')[0][0]).toBe(427);
    });
});
