import { describe, expect, it } from 'vitest';
import { destinoDeVoltar, jaFeito, lugaresDoCulto, situacao } from '@/lib/ao-vivo';
import { EscalaItem, EventoCargo } from '@/types/database';

const item = (id: number, p: Partial<EscalaItem> = {}): EscalaItem => ({ id, evento_id: 1, ordem: id, titulo: `Momento ${id}`, tipo: 'fixo', ...p });
const feito = (id: number, hora: string) => item(id, { status: 'concluido', hora_inicio: `2026-01-03T${hora}:00Z` });

/** 1 section, 2 and 3 moments, 4 section, 5 moment. */
const culto = (mudar: Record<number, EscalaItem> = {}) =>
    [item(1, { tipo: 'seccao' }), item(2), item(3), item(4, { tipo: 'seccao' }), item(5)].map(i => mudar[i.id] ?? i);

describe('situacao', () => {
    it('before starting, the first moment is next', () => {
        expect(situacao(culto())).toMatchObject({ estado: 'por-comecar', atual: null, seguinte: { id: 2 }, anterior: null, total: 3 });
        expect(situacao([]).estado).toBe('vazio');
    });
    it('while running, skips the sections', () => {
        const s = situacao(culto({ 2: feito(2, '10:00'), 3: item(3, { status: 'atual' }) }));
        expect(s).toMatchObject({ estado: 'a-decorrer', atual: { id: 3 }, seguinte: { id: 5 }, anterior: { id: 2 }, numero: 2, total: 3 });
    });
    it('stopped half way goes on from there, and after the last one it is over', () => {
        expect(situacao(culto({ 2: feito(2, '10:00') }))).toMatchObject({ estado: 'parado', seguinte: { id: 3 }, anterior: { id: 2 } });
        expect(situacao(culto({ 2: feito(2, '10:00'), 3: feito(3, '10:10'), 5: feito(5, '10:20') }))).toMatchObject({ estado: 'terminado', seguinte: null, anterior: { id: 5 } });
    });
    it('after going back and stopping, goes on from the one that was on last', () => {
        expect(situacao(culto({ 2: feito(2, '10:15'), 3: feito(3, '10:10') }))).toMatchObject({ estado: 'parado', seguinte: { id: 3 } });
    });
});

describe('jaFeito', () => {
    it('after going back, what is ahead is not done', () => {
        const escala = culto({ 2: item(2, { status: 'atual' }), 3: feito(3, '10:10') });
        expect(jaFeito(escala, escala[2])).toBe(false);
        const fim = culto({ 3: feito(3, '10:10') });
        expect(jaFeito(fim, fim[2])).toBe(true);
    });
});

describe('destinoDeVoltar', () => {
    const noFim = culto({ 2: feito(2, '10:00'), 5: item(5, { status: 'atual' }) });
    it('goes to the one before in the programme', () => {
        expect(destinoDeVoltar(noFim)).toEqual({ ir: 3 });
    });
    it('after a jump, goes back to where it was', () => {
        expect(destinoDeVoltar(noFim, { de: 2, para: 5 })).toEqual({ ir: 2 });
    });
    it('ignores the last change when someone else moved meanwhile', () => {
        expect(destinoDeVoltar(noFim, { de: 2, para: 3 })).toEqual({ ir: 3 });
    });
    it('on the first moment, the service goes back to not started', () => {
        const escala = culto({ 2: item(2, { status: 'atual' }) });
        expect(destinoDeVoltar(escala)).toEqual({ limpar: 2 });
        expect(destinoDeVoltar(escala, { de: null, para: 2 })).toEqual({ limpar: 2 });
        expect(destinoDeVoltar(culto())).toBeNull();
    });
    it('after finishing by mistake, goes back to the last moment', () => {
        const escala = culto({ 2: feito(2, '10:00'), 3: feito(3, '10:10'), 5: feito(5, '10:20') });
        expect(destinoDeVoltar(escala)).toEqual({ ir: 5 });
        expect(destinoDeVoltar(escala, { de: 5, para: null })).toEqual({ ir: 5 });
    });
});

describe('lugaresDoCulto', () => {
    const cargos: EventoCargo[] = [
        { id: 10, evento_id: 1, funcao_id: 7, confirmado: true, pessoa_id: 1, membro: { id: 1, nome: 'Ana' }, funcao: { id: 7, nome: 'Som', cor: '', permite_externo: false } },
        { id: 11, evento_id: 1, funcao_id: 8, confirmado: true, pessoa_id: 2, membro: { id: 2, nome: 'Bia' }, substituto_id: 3, substituto: { id: 3, nome: 'Rui' }, motivo_substitucao: 'Doente', funcao: { id: 8, nome: 'Pregador', cor: '', permite_externo: true } },
        { id: 12, evento_id: 1, funcao_id: 9, confirmado: false },
    ];
    it('puts who is on now first, and leaves out empty places', () => {
        const escala = [
            item(1, { participantes: [{ pessoa_id: 4, nome: 'Eva', papel: 'piano' }, {}] }),
            item(2, { titulo: 'Mensagem', status: 'atual', participantes: [{ funcao_id: 8 }] }),
        ];
        expect(lugaresDoCulto(escala, cargos).map(l => [l.nome, l.onde, l.agora, l.original])).toEqual([
            ['Rui', 'Pregador', true, 'Bia'],
            ['Eva', 'Momento 1, piano', false, null],
            ['Ana', 'Som', false, null],
        ]);
    });
});
