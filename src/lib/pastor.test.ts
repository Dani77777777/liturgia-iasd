import { describe, expect, it } from 'vitest';
import { ePastor, nomeDePastor, semTitulo } from '@/lib/pastor';

describe('pastor', () => {
    it('reconhece o título só no início do nome', () => {
        expect(['Pr. Rui Exemplo', 'pr Rui', 'Pr.Rui', 'Pastor Rui', 'Pra. Eva', 'Pastora Eva'].map(ePastor)).toEqual(Array(6).fill(true));
        expect(['Rui Pastor', 'Priscila Exemplo', 'Prazeres Exemplo', 'Pastor', 'Pr.', ''].map(ePastor)).toEqual(Array(6).fill(false));
    });

    it('junta o título uma só vez', () => {
        expect(nomeDePastor(' Rui Exemplo ')).toBe('Pr. Rui Exemplo');
        expect(nomeDePastor('Pastora Eva')).toBe('Pastora Eva');
        expect(semTitulo('Pr. Rui Exemplo')).toBe('Rui Exemplo');
        expect(semTitulo('Rui Pastor')).toBe('Rui Pastor');
    });
});
