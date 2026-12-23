import { describe, expect, it } from 'vitest';
import { lembrado, lembrar, mudarDono } from '@/lib/memoria';

describe('memoria', () => {
    it('mantém para a mesma pessoa e esquece quando entra outra ou sai', () => {
        mudarDono('a');
        lembrar('escala', [1]);
        mudarDono('a');
        expect(lembrado('escala')).toEqual([1]);
        mudarDono('b');
        expect(lembrado('escala')).toBeNull();
        lembrar('escala', [2]);
        mudarDono(null);
        expect(lembrado('escala')).toBeNull();
    });
});
