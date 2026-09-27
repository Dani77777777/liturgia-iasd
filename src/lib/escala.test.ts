import { describe, expect, it } from 'vitest';
import { EscalaItem } from '@/types/database';
import { indiceAnterior, indiceSeguinte, nomeResponsavel, previsaoCulto, segundosRestantes } from '@/lib/escala';
import { dataParaBD, formatarContagem, parseDataEvento } from '@/lib/datas';

let nextId = 1;
const item = (p: Partial<EscalaItem>): EscalaItem => ({
    id: nextId++, evento_id: 1, ordem: nextId, titulo: 'x', tipo: 'fixo', ...p,
});

describe('parseDataEvento', () => {
    it('keeps the calendar day regardless of timezone', () => {
        const d = parseDataEvento('2026-09-19T00:00:00+00:00');
        expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 8, 19]);
        expect(dataParaBD(d)).toBe('2026-09-19');
    });
});

describe('formatarContagem', () => {
    it('formats remaining and overtime', () => {
        expect(formatarContagem(125)).toBe('02:05');
        expect(formatarContagem(-5)).toBe('+00:05');
    });
});

describe('navegação', () => {
    const escala = [
        item({ tipo: 'seccao' }),
        item({ tipo: 'musica' }),
        item({ tipo: 'seccao' }),
        item({ tipo: 'responsabilidade', status: 'atual' }),
        item({ tipo: 'fixo' }),
    ];

    it('skips sections', () => {
        expect(indiceSeguinte(escala, -1)).toBe(1);
        expect(indiceSeguinte(escala)).toBe(4);
        expect(indiceAnterior(escala)).toBe(1);
        expect(indiceAnterior(escala, 1)).toBe(-1);
        expect(indiceSeguinte(escala, 4)).toBe(-1);
    });
});

describe('nomeResponsavel', () => {
    it('prefers the substitute', () => {
        expect(nomeResponsavel({ membro: { id: 1, nome: 'Ana' }, substituto_id: 2, substituto: { id: 2, nome: 'Rui' } })).toBe('Rui');
        expect(nomeResponsavel({ pessoa_nome: 'Convidado' })).toBe('Convidado');
        expect(nomeResponsavel({})).toBeNull();
    });
});

describe('segundosRestantes', () => {
    it('counts from start + duration', () => {
        const agora = new Date(2026, 8, 19, 10, 0, 0);
        const i = item({ duracao: 5, hora_inicio: new Date(2026, 8, 19, 9, 58, 0).toISOString() });
        expect(segundosRestantes(i, agora)).toBe(180);
    });
    it('uses the fixed end time', () => {
        const agora = new Date(2026, 8, 19, 10, 0, 0);
        expect(segundosRestantes(item({ hora_fim_fixa: '10:30:00' }), agora)).toBe(1800);
    });
});

describe('previsaoCulto', () => {
    const evento = { data: '2026-09-19T00:00:00+00:00', hora: '10:00:00' };

    it('returns null when some item has no timing', () => {
        expect(previsaoCulto([item({ duracao: 5 }), item({})], evento)).toBeNull();
    });

    it('follows the plan before the service starts', () => {
        const p = previsaoCulto([item({ duracao: 10 }), item({ tipo: 'seccao' }), item({ duracao: 20 })], evento, new Date(2026, 8, 19, 9, 0));
        expect(p?.fimPrevisto).toEqual(new Date(2026, 8, 19, 10, 30));
        expect(p?.atrasoMin).toBe(0);
    });

    it('reports delay when the current item runs over', () => {
        const escala = [
            item({ duracao: 10, status: 'atual', hora_inicio: new Date(2026, 8, 19, 10, 0).toISOString() }),
            item({ duracao: 20 }),
        ];
        // 10:15 — first item should have ended at 10:10
        const p = previsaoCulto(escala, evento, new Date(2026, 8, 19, 10, 15));
        expect(p?.fimPrevisto).toEqual(new Date(2026, 8, 19, 10, 35));
        expect(p?.atrasoMin).toBe(5);
    });

    it('fixed end times absorb earlier delays', () => {
        const escala = [
            item({ duracao: 10, status: 'atual', hora_inicio: new Date(2026, 8, 19, 10, 0).toISOString() }),
            item({ hora_fim_fixa: '11:00:00' }),
        ];
        const p = previsaoCulto(escala, evento, new Date(2026, 8, 19, 10, 20));
        expect(p?.fimPrevisto).toEqual(new Date(2026, 8, 19, 11, 0));
        expect(p?.atrasoMin).toBe(0);
    });
});
