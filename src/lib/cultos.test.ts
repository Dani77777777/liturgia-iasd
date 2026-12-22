import { describe, expect, it } from 'vitest';

import { lugaresDoModelo } from '@/lib/cultos';

describe('lugaresDoModelo', () => {
    it('gives one place per person', () => {
        expect(lugaresDoModelo({ cargos: [
            { id: 1, modelo_id: 1, funcao_id: 5, quantidade: 1 },
            { id: 2, modelo_id: 1, funcao_id: 9, quantidade: 3 },
        ] })).toEqual([5, 9, 9, 9]);
    });
    it('works without a team', () => {
        expect(lugaresDoModelo({})).toEqual([]);
    });
});
